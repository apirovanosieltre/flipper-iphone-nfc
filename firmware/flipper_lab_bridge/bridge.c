#include <furi.h>
#include <rpc/rpc_app.h>
#include <stdio.h>
#include <string.h>

#define BRIDGE_STOP (1U << 0)
#define BRIDGE_MAGIC_0 0x46
#define BRIDGE_MAGIC_1 0x4c
#define BRIDGE_VERSION 1
#define BRIDGE_HELLO 1
#define BRIDGE_HELLO_REPLY 0x81

typedef struct {
    RpcAppSystem* rpc;
    FuriThreadId thread;
    FuriMutex* mutex;
} Bridge;

// Only a fixed diagnostic frame is supported. No NFC, storage, keys or RF operations.
static void bridge_callback(const RpcAppSystemEvent* event, void* context) {
    Bridge* bridge = context;
    furi_mutex_acquire(bridge->mutex, FuriWaitForever);
    RpcAppSystem* rpc = bridge->rpc;
    bool stop = false;

    if(event->type == RpcAppEventTypeSessionClose) {
        rpc_system_app_set_callback(rpc, NULL, NULL);
        bridge->rpc = NULL;
        stop = true;
    } else if(event->type == RpcAppEventTypeAppExit) {
        rpc_system_app_confirm(rpc, true);
        stop = true;
    } else if(event->type == RpcAppEventTypeDataExchange) {
        bool valid = event->data.type == RpcAppSystemEventDataTypeBytes &&
                     event->data.bytes.size == 8 && event->data.bytes.ptr;
        if(valid) {
            const uint8_t* in = event->data.bytes.ptr;
            valid = in[0] == BRIDGE_MAGIC_0 && in[1] == BRIDGE_MAGIC_1 &&
                    in[2] == BRIDGE_VERSION && in[3] == BRIDGE_HELLO;
            if(valid) {
                uint8_t reply[10] = {BRIDGE_MAGIC_0, BRIDGE_MAGIC_1, BRIDGE_VERSION,
                                     BRIDGE_HELLO_REPLY, 0, 0, 0, 0, 1, 0};
                memcpy(reply + 4, in + 4, 4);
                // Feature byte 1: diagnostics only. RF capability byte: 0.
                rpc_system_app_exchange_data(rpc, reply, sizeof(reply));
            }
        }
        rpc_system_app_confirm(rpc, valid);
    } else {
        rpc_system_app_confirm(rpc, false);
    }

    if(stop) furi_thread_flags_set(bridge->thread, BRIDGE_STOP);
    furi_mutex_release(bridge->mutex);
}

int32_t flipper_lab_bridge_app(void* args) {
    // Official loader supplies this context when started with args="RPC".
    // Manual launch without an RPC context exits immediately.
    RpcAppSystem* rpc = NULL;
    if(!args || sscanf((const char*)args, "RPC %p", (void**)&rpc) != 1 || !rpc) return 0;

    Bridge bridge = {
        .rpc = rpc,
        .thread = furi_thread_get_current_id(),
        .mutex = furi_mutex_alloc(FuriMutexTypeNormal),
    };
    furi_mutex_acquire(bridge.mutex, FuriWaitForever);
    rpc_system_app_set_callback(rpc, bridge_callback, &bridge);
    rpc_system_app_send_started(rpc);
    furi_mutex_release(bridge.mutex);

    furi_thread_flags_wait(BRIDGE_STOP, FuriFlagWaitAny, FuriWaitForever);
    furi_mutex_acquire(bridge.mutex, FuriWaitForever);
    if(bridge.rpc) {
        rpc_system_app_send_exited(bridge.rpc);
        rpc_system_app_set_callback(bridge.rpc, NULL, NULL);
        bridge.rpc = NULL;
    }
    furi_mutex_release(bridge.mutex);
    // Let the RPC callback return before the external application's code is unloaded.
    furi_delay_tick(1);
    furi_mutex_free(bridge.mutex);
    return 0;
}
