//! Offline prototype of the one-shot handoff. Not wired into HTTP or the ledger.
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::Instant,
};

use serde_json::Value;
use tokio::sync::oneshot;
use uuid::Uuid;

#[derive(PartialEq, Eq)]
struct Binding {
    key_id: String,
    connection_id: String,
    public_model: String,
    upstream_model: String,
    // Exact parsed prefix through the original user turn; not model-authenticated data.
    prefix: Value,
}

struct Entry {
    binding: Binding,
    until: Instant,
    result: oneshot::Sender<String>,
}

type Entries = Arc<Mutex<HashMap<Uuid, Entry>>>;

struct Pending {
    entries: Entries,
    capacity: usize,
}

struct Hold {
    entries: Entries,
    id: Uuid,
    result: oneshot::Receiver<String>,
}

#[derive(Debug, PartialEq, Eq)]
enum ResumeError {
    Unavailable,
    InvalidResult,
}

impl Pending {
    fn new(capacity: usize) -> Self {
        Self {
            entries: Entries::default(),
            capacity,
        }
    }

    fn park(&self, binding: Binding, until: Instant) -> Option<Hold> {
        let mut entries = self.entries.lock().expect("pending lock poisoned");
        let now = Instant::now();
        entries.retain(|_, entry| entry.until > now && !entry.result.is_closed());
        if entries.len() >= self.capacity || until <= now {
            return None;
        }
        let id = loop {
            let candidate = Uuid::new_v4();
            if !entries.contains_key(&candidate) {
                break candidate;
            }
        };
        let (tx, result) = oneshot::channel();
        entries.insert(
            id,
            Entry {
                binding,
                until,
                result: tx,
            },
        );
        Some(Hold {
            entries: self.entries.clone(),
            id,
            result,
        })
    }

    fn resume(&self, id: Uuid, binding: &Binding, text: String) -> Result<(), ResumeError> {
        let mut entries = self.entries.lock().expect("pending lock poisoned");
        let entry = entries.get(&id).ok_or(ResumeError::Unavailable)?;
        if entry.until <= Instant::now() || entry.result.is_closed() {
            entries.remove(&id);
            return Err(ResumeError::Unavailable);
        }
        if &entry.binding != binding {
            return Err(ResumeError::Unavailable);
        }
        // Length in UTF-8 bytes. Reject rather than truncate or alter tool output.
        if text.is_empty() || text.len() > 4096 {
            return Err(ResumeError::InvalidResult);
        }
        let entry = entries.remove(&id).expect("checked under the same lock");
        entry
            .result
            .send(text)
            .map_err(|_| ResumeError::Unavailable)
    }
}

impl Drop for Hold {
    fn drop(&mut self) {
        self.entries
            .lock()
            .expect("pending lock poisoned")
            .remove(&self.id);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::{sync::Barrier, thread, time::Duration};

    fn bind() -> Binding {
        Binding {
            key_id: "key-a".into(),
            connection_id: "connection-a".into(),
            public_model: "agy-acp/fixture-medium".into(),
            upstream_model: "fixture-medium".into(),
            prefix: json!([{"role":"user","content":"read fixture.txt"}]),
        }
    }

    fn deadline() -> Instant {
        Instant::now() + Duration::from_secs(10)
    }

    #[test]
    fn rejected_binding_does_not_consume_live_slot() {
        let registry = Pending::new(1);
        let mut hold = registry.park(bind(), deadline()).unwrap();
        for candidate in [
            Binding {
                key_id: "key-b".into(),
                ..bind()
            },
            Binding {
                connection_id: "connection-b".into(),
                ..bind()
            },
            Binding {
                public_model: "another-name".into(),
                ..bind()
            },
            Binding {
                upstream_model: "fixture-high".into(),
                ..bind()
            },
            Binding {
                prefix: json!([{"role":"user","content":"altered"}]),
                ..bind()
            },
        ] {
            assert_eq!(
                registry.resume(hold.id, &candidate, "wrong".into()),
                Err(ResumeError::Unavailable)
            );
        }
        assert_eq!(
            registry.resume(Uuid::new_v4(), &bind(), "wrong".into()),
            Err(ResumeError::Unavailable)
        );
        assert_eq!(
            registry.resume(hold.id, &bind(), "é".repeat(2049)),
            Err(ResumeError::InvalidResult)
        );
        assert!(matches!(
            hold.result.try_recv(),
            Err(oneshot::error::TryRecvError::Empty)
        ));
        assert_eq!(
            registry.resume(hold.id, &bind(), " fixture\n".into()),
            Ok(())
        );
        assert_eq!(hold.result.try_recv().unwrap(), " fixture\n");
        assert_eq!(
            registry.resume(hold.id, &bind(), "replay".into()),
            Err(ResumeError::Unavailable)
        );
    }

    #[test]
    fn concurrent_resume_has_one_winner() {
        let registry = Pending::new(1);
        let mut hold = registry.park(bind(), deadline()).unwrap();
        let gate = Barrier::new(2);
        let id = hold.id;
        let results = thread::scope(|scope| {
            let contenders = ["left", "right"].map(|text| {
                let gate = &gate;
                let registry = &registry;
                scope.spawn(move || {
                    gate.wait();
                    (text, registry.resume(id, &bind(), text.into()))
                })
            });
            contenders.map(|worker| worker.join().unwrap())
        });
        let winners: Vec<_> = results
            .iter()
            .filter(|(_, result)| result.is_ok())
            .collect();
        assert_eq!(winners.len(), 1);
        assert_eq!(hold.result.try_recv().unwrap(), winners[0].0);
        assert!(registry.entries.lock().unwrap().is_empty());
    }

    #[test]
    fn expiry_and_drop_release_capacity_without_delivering() {
        let registry = Pending::new(1);
        assert!(registry.park(bind(), Instant::now()).is_none());
        let mut old = registry.park(bind(), deadline()).unwrap();
        assert!(registry.park(bind(), deadline()).is_none());
        registry
            .entries
            .lock()
            .unwrap()
            .get_mut(&old.id)
            .unwrap()
            .until = Instant::now();
        assert_eq!(
            registry.resume(old.id, &bind(), "late".into()),
            Err(ResumeError::Unavailable)
        );
        assert!(matches!(
            old.result.try_recv(),
            Err(oneshot::error::TryRecvError::Closed)
        ));
        let active = registry.park(bind(), deadline()).unwrap();
        let active_id = active.id;
        drop(old);
        assert!(registry.park(bind(), deadline()).is_none());
        drop(active);
        assert_eq!(
            registry.resume(active_id, &bind(), "after cancel".into()),
            Err(ResumeError::Unavailable)
        );
        assert!(registry.park(bind(), deadline()).is_some());
    }
}
