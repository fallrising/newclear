const maxMessage = 8 * 1024 * 1024;
const maxHeader = 16384;
const maxPendingApprovals = 32;
const maxActiveItems = 128;
const decode = new TextDecoder('utf-8', {fatal: true});
const itemStatuses = new Map([
  ['commandExecution', 'terminal'],
  ['fileChange', 'coding'],
  ['webSearch', 'browsing'],
]);
const approvals = new Set([
  'item/commandExecution/requestApproval', 'item/fileChange/requestApproval',
  'item/permissions/requestApproval', 'item/tool/requestUserInput',
  'mcpServer/elicitation/request',
]);
const serverMethods = [
  'turn/started', 'turn/completed', 'item/started', 'item/completed', 'serverRequest/resolved', ...approvals,
].map(method => `"${method}"`);
const handshakeEnd = Buffer.from('\r\n\r\n');
const isId = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
const isRpcId = value => isId(value) || Number.isSafeInteger(value);

export function observeTurns(emit) {
  // The TUI supplies both fields for a submitted user message. Its internal
  // title and recap requests also use turn/start, with neither field set.
  const starts = new Map();
  let active;
  let closed = false;

  function show(status) {
    if (active.visible === status) return;
    active.visible = status;
    emit(status, active.scope);
  }

  function resolveApproval(id) {
    if (!active?.pending.delete(id) || active.pending.size || active.approvalOverflow) return;
    const activity = [...active.items.values()].at(-1) ?? 'thinking';
    active.seen.add(activity);
    show(activity);
  }

  return {
    client(message) {
      if (closed || !isRpcId(message?.id)) return;
      const {method, params, id} = message;
      if (method === 'turn/start' && params?.turnTrigger === 'user' &&
          isId(params.clientUserMessageId) && isId(params.threadId)) {
        if (starts.size < 32) starts.set(id, params.threadId);
      } else if (!Object.hasOwn(message, 'method') &&
          (Object.hasOwn(message, 'result') || Object.hasOwn(message, 'error'))) {
        resolveApproval(id);
      }
    },
    server(message) {
      if (closed) return;
      const {method, params, id, error} = message ?? {};
      if (!method && starts.has(id)) {
        if (error) {
          starts.delete(id);
          emit('error', {});
        }
        return;
      }
      const thread = params?.threadId;
      if (method === 'turn/started' && isId(params?.turn?.id) && params.turn.status === 'inProgress') {
        const request = [...starts].find(([, requestedThread]) => requestedThread === thread);
        if (!request) return;
        starts.delete(request[0]);
        if (active) emit('error', active.scope);
        active = {thread, id: params.turn.id, scope: {}, seen: new Set(['thinking']),
          pending: new Set(), items: new Map()};
        show('thinking');
        return;
      }
      if (!active || active.thread !== thread) return;
      if (method === 'turn/completed' && active.id === params.turn?.id) {
        const turn = params.turn;
        const completed = turn.status === 'completed' && turn.error == null && !active.approvalOverflow;
        emit(completed ? 'done' : 'error', active.scope);
        active = undefined;
      } else if (method === 'serverRequest/resolved') {
        resolveApproval(params.requestId);
      } else if (active.id === params.turnId) {
        if (approvals.has(method) && isRpcId(id) && params.isBlocking !== false) {
          if (!active.pending.has(id) && active.pending.size === maxPendingApprovals) {
            active.approvalOverflow = true;
          } else {
            active.pending.add(id);
          }
          show('needs-you');
        }
        if (method === 'item/started' || method === 'item/completed') {
          const item = params.item;
          const status = itemStatuses.get(item?.type);
          if (!status || !isId(item.id)) return;
          if (method === 'item/completed') {
            active.items.delete(item.id);
          } else if (active.items.size < maxActiveItems) {
            active.items.set(item.id, status);
          }
          if (item.status === 'declined' || active.pending.size || active.approvalOverflow ||
              active.seen.has(status)) return;
          active.seen.add(status);
          show(status);
        }
      }
    },
    end() {
      closed = true;
      if (active || starts.size) emit('error', active?.scope ?? {});
      active = undefined;
      starts.clear();
    },
  };
}

// Read the side of a WebSocket byte relay without modifying bytes on the wire.
// Codex's private Unix socket uses RFC 6455 text messages without compression.
export function inspectWebSocket(masked, onMessage, onInvalid) {
  let handshake = Buffer.alloc(0);
  let frameHeader = Buffer.alloc(0);
  let frame;
  let textParts = [];
  let textSize = 0;
  let inText = false;
  let stopped = false;

  function frameEnd() {
    if (!frame.text || !frame.fin) return;
    if (textSize > maxMessage) throw new Error('WebSocket observation exceeds limit');
    const body = Buffer.concat(textParts, textSize);
    // Parse relevant messages only. Raw content is not retained or logged.
    if (masked ? body.includes('"turn/start"') ||
      (body.includes('"id"') && (body.includes('"result"') || body.includes('"error"'))) :
      serverMethods.some(method => body.includes(method)) ||
        (body.includes('"id"') && body.includes('"error"'))) {
      onMessage(JSON.parse(decode.decode(body)));
    }
    textParts = [];
    textSize = 0;
    inText = false;
  }

  return chunk => {
    if (stopped) return;
    try {
      if (handshake) {
        const prefix = chunk.subarray(0, Math.min(chunk.length, maxHeader + 4));
        const header = Buffer.concat([handshake, prefix]);
        const end = header.indexOf(handshakeEnd);
        if (end < 0 && header.length <= maxHeader) {
          handshake = header;
          return;
        }
        if (end < 0 || end > maxHeader || !header.subarray(0, end).toString('ascii').startsWith(masked ? 'GET ' : 'HTTP/1.1 101 ')) {
          throw new Error('invalid WebSocket upgrade');
        }
        chunk = chunk.subarray(end + 4 - handshake.length);
        handshake = undefined;
      }
      while (chunk.length > 0) {
        if (!frame) {
          const header = Buffer.concat([frameHeader, chunk.subarray(0, 14 - frameHeader.length)]);
          const sizeCode = header.length >= 2 ? header[1] & 127 : 0;
          const headerSize = 2 + (sizeCode === 126 ? 2 : sizeCode === 127 ? 8 : 0) + (masked ? 4 : 0);
          if (header.length < headerSize) {
            frameHeader = header;
            return;
          }
          chunk = chunk.subarray(headerSize - frameHeader.length);
          frameHeader = Buffer.alloc(0);
          const opcode = header[0] & 15;
          const fin = Boolean(header[0] & 128);
          if ((header[0] & 112) || Boolean(header[1] & 128) !== masked ||
              ![0, 1, 2, 8, 9, 10].includes(opcode)) throw new Error('invalid WebSocket frame');
          const length = sizeCode === 126 ? header.readUInt16BE(2) :
            sizeCode === 127 ? Number(header.readBigUInt64BE(2)) : sizeCode;
          if (!Number.isSafeInteger(length)) throw new Error('invalid WebSocket length');
          if (opcode === 1) inText = true;
          frame = {remaining: length, offset: 0, fin, text: inText && (opcode === 0 || opcode === 1),
            mask: masked ? header.subarray(headerSize - 4, headerSize) : null};
        }
        const count = Math.min(frame.remaining, chunk.length);
        if (frame.text) {
          textSize += count;
          if (textSize > maxMessage) {
            textParts = [];
          } else if (count) {
            const bytes = Buffer.from(chunk.subarray(0, count));
            if (frame.mask) {
              for (let i = 0; i < count; i++) bytes[i] ^= frame.mask[(frame.offset + i) % 4];
            }
            textParts.push(bytes);
          }
        }
        chunk = chunk.subarray(count);
        frame.remaining -= count;
        frame.offset += count;
        if (!frame.remaining) {
          frameEnd();
          frame = undefined;
        }
      }
    } catch {
      stopped = true;
      textParts = [];
      onInvalid();
    }
  };
}
