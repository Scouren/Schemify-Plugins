import os
import socket, json, sys
s = socket.socket(socket.AF_UNIX); s.connect(os.environ.get("SCHEMIFY_RPC", "/tmp/demo/rpc.sock"))
s.sendall((json.dumps({"jsonrpc": "2.0", "id": 1, "method": sys.argv[1], "params": sys.argv[2:]}) + "\n").encode())
f = s.makefile()
for l in f:
    d = json.loads(l)
    if d.get("id") == 1:
        print(json.dumps(d.get("result", d.get("error")))); break
