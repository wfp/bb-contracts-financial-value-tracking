extern crate pretty_env_logger;
#[macro_use] extern crate log;
#[macro_use] extern crate lazy_static;
#[macro_use] extern crate prometheus;

use std::convert::Infallible;
use std::net::SocketAddr;

use hyper::{Body, Client, Request, Response, Server, client::HttpConnector, Method};
use hyper::service::{make_service_fn, service_fn};
use jsonrpc_core::types::{Request as RpcRequest, Response as RpcResponse};
use prometheus::{IntCounterVec, TextEncoder, Encoder};

lazy_static! {
    static ref CLIENT: Client<HttpConnector, Body> = Client::builder()
        .retry_canceled_requests(true)
        .build_http();
    static ref RPC_REQUESTS_COUNTER: IntCounterVec =
        register_int_counter_vec!("rpc_requests_total", "The total number of RPC requests received", &["method"]).unwrap();
}

fn id_to_str(id: &jsonrpc_core::types::Id) -> String {
    match id {
        jsonrpc_core::types::Id::Null => "null".to_owned(),
        jsonrpc_core::types::Id::Num(id) => id.to_string(),
        jsonrpc_core::types::Id::Str(id) => id.to_owned(),
    }
}

fn log_rpc_request(req: &jsonrpc_core::types::Call) {
    match req {
        jsonrpc_core::types::Call::Invalid { id } => {
            warn!("[{}] <- Invalid request", id_to_str(id));
        },
        jsonrpc_core::types::Call::Notification(notif) => {
            info!("[NOTIF] <- {}({})", notif.method, serde_json::to_string(&notif.params).unwrap());
        },
        jsonrpc_core::types::Call::MethodCall(call) => {
            // info!("[{}] <- {}({})", id_to_str(&call.id), call.method, serde_json::to_string(&call.params).unwrap());
            RPC_REQUESTS_COUNTER.with_label_values(&[&call.method]).inc();
        },
    }
}

fn log_rpc_response(req: &jsonrpc_core::types::response::Output) {
    match req {
        jsonrpc_core::types::response::Output::Failure(failure) => {
            warn!("[{}] -> [ERROR::{}] {}", id_to_str(&failure.id), failure.error.code.code(), failure.error.message);
        },
        jsonrpc_core::types::response::Output::Success(success) => {
            // info!("[{}] -> {}", id_to_str(&success.id), serde_json::to_string(&success.result).unwrap());
            // info!("[{}] -> {} bytes", id_to_str(&success.id), serde_json::to_string(&success.result).unwrap().len());
        },
    }
}

async fn handler(req: Request<Body>) -> hyper::Result<Response<Body>> {
    match (req.method(), req.uri().path()) {
        (&Method::GET, "/metrics") => {
            let mut buffer = Vec::new();
            let encoder = TextEncoder::new();

            // Gather the metrics.
            let metric_families = prometheus::gather();
            // Encode them to send.
            encoder.encode(&metric_families, &mut buffer).unwrap();

            let response = Response::new(Body::from(buffer));
            return Ok(response);
        },
        _ => {},
    }

    let (mut req_head, req_body) = req.into_parts();
    let req_body = hyper::body::to_bytes(req_body).await?;
    let req_method = req_head.method.clone();
    if req_method == Method::POST {
        match serde_json::from_slice::<RpcRequest>(&req_body) {
            Err(e) => {
                error!("[ERROR] Failed to decode RPC request: {:?}", e);
            },
            Ok(RpcRequest::Single(rpc_req)) => {
                log_rpc_request(&rpc_req);
            },
            Ok(RpcRequest::Batch(rpc_reqs)) => {
                for rpc_req in rpc_reqs.iter() {
                    log_rpc_request(rpc_req);
                }
            },
        }
    }

    let mut req_uri_parts = req_head.uri.into_parts();
    req_uri_parts.scheme = Some(hyper::http::uri::Scheme::HTTP);
    req_uri_parts.authority = Some(hyper::http::uri::Authority::from_static("localhost:8545"));
    req_head.uri = hyper::Uri::from_parts(req_uri_parts).unwrap();
    let req = Request::from_parts(req_head, req_body.into());
    let res = (*CLIENT).request(req).await?;

    let (res_head, res_body) = res.into_parts();
    let res_body = hyper::body::to_bytes(res_body).await?;
    if req_method == Method::POST {
        match serde_json::from_slice::<RpcResponse>(&res_body) {
            Err(e) => {
                error!("[ERROR] Failed to decode RPC response: {:?}", e);
            },
            Ok(RpcResponse::Single(rpc_res)) => {
                log_rpc_response(&rpc_res);
            },
            Ok(RpcResponse::Batch(rpc_ress)) => {
                for rpc_res in rpc_ress.iter() {
                    log_rpc_response(rpc_res);
                }
            },
        }
    }

    let res = Response::from_parts(res_head, res_body.into());
    Ok(res)
}

async fn shutdown_signal() {
    // Wait for the CTRL+C signal
    tokio::signal::ctrl_c()
        .await
        .expect("failed to install CTRL+C signal handler");
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    pretty_env_logger::formatted_timed_builder()
        .filter_level(log::LevelFilter::Info)
        .init();

    let addr = SocketAddr::from(([127, 0, 0, 1], 8547));

    let make_svc = make_service_fn(|_conn| async {
        Ok::<_, Infallible>(service_fn(handler))
    });

    let server = Server::bind(&addr)
        .tcp_sleep_on_accept_errors(true)
        .serve(make_svc);
    info!("Server running on {:?}", addr);

    let graceful = server.with_graceful_shutdown(shutdown_signal());
    graceful.await?;
    Ok(())
}
