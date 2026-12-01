//! Shared reqwest client: timeouts + env proxy (HTTP_PROXY / HTTPS_PROXY / ALL_PROXY).

use std::time::Duration;

use anyhow::{Context, Result};
use reqwest::{Client, Proxy};
use tracing::info;

pub fn build_http_client() -> Result<Client> {
    client_builder()?.build().context("build reqwest client")
}

/// The explicit Antigravity stream must not redirect or replay an inference POST.
pub fn single_dispatch_client() -> Result<&'static Client> {
    static CLIENT: std::sync::OnceLock<Result<Client>> = std::sync::OnceLock::new();
    CLIENT
        .get_or_init(|| {
            client_builder()?
                .redirect(reqwest::redirect::Policy::none())
                .retry(reqwest::retry::never())
                .build()
                .context("build single-dispatch client")
        })
        .as_ref()
        .map_err(|_| anyhow::anyhow!("single-dispatch client unavailable"))
}

fn client_builder() -> Result<reqwest::ClientBuilder> {
    let mut builder = Client::builder()
        .timeout(Duration::from_secs(300))
        .connect_timeout(Duration::from_secs(15))
        .pool_max_idle_per_host(32)
        .danger_accept_invalid_certs(false);

    // Prefer HTTPS_PROXY, then HTTP_PROXY, then ALL_PROXY (common corporate setup).
    let proxy_url = std::env::var("HTTPS_PROXY")
        .or_else(|_| std::env::var("https_proxy"))
        .or_else(|_| std::env::var("HTTP_PROXY"))
        .or_else(|_| std::env::var("http_proxy"))
        .or_else(|_| std::env::var("ALL_PROXY"))
        .or_else(|_| std::env::var("all_proxy"))
        .ok();

    if let Some(url) = proxy_url {
        // The proxy URL may carry credentials; log only scheme/host/port.
        let shown = reqwest::Url::parse(&url)
            .map(|u| {
                format!(
                    "{}://{}:{}",
                    u.scheme(),
                    u.host_str().unwrap_or("?"),
                    u.port_or_known_default().unwrap_or(0)
                )
            })
            .unwrap_or_else(|_| "<unparsable>".into());
        info!(proxy = %shown, "using upstream HTTP proxy from env");
        let proxy = Proxy::all(&url).context("invalid upstream proxy URL")?;
        builder = builder.proxy(proxy);
    }

    // NO_PROXY is handled by reqwest when using system proxy on some builds;
    // with explicit Proxy::all, no_proxy list can be set if present.
    if let Ok(no) = std::env::var("NO_PROXY").or_else(|_| std::env::var("no_proxy")) {
        // reqwest Proxy::all doesn't chain no_proxy easily without system proxy;
        // document: set proxy that honors no_proxy, or leave unset for local upstreams.
        let _ = no;
    }

    Ok(builder)
}
