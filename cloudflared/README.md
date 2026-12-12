# Cloudflare Tunnel setup

Exposes the self-hosted backend (`docker-compose.yml`, port 8080) to the internet at
`api.mrgreenbowls.com` without opening a router port, via a Cloudflare Tunnel running
as a Windows service.

`config.yml` here is the live config, copied from `C:\Users\prave\.cloudflared\config.yml`.
The actual credentials file (`<tunnel-id>.json`) is a private key and is never committed -
it's generated locally by `cloudflared tunnel create` and lives only under
`C:\Users\prave\.cloudflared\`.

## Rebuilding from scratch

If the tunnel or service ever need to be fully recreated:

```powershell
winget install --id Cloudflare.cloudflared -e
cloudflared tunnel login
cloudflared tunnel create mrgreenbowls-backend
# delete any stale DNS record for api.mrgreenbowls.com in the Cloudflare dashboard first
# if one already points at an old tunnel ID, then:
cloudflared tunnel route dns mrgreenbowls-backend api.mrgreenbowls.com
```

Copy `config.yml` from this folder to `C:\Users\prave\.cloudflared\config.yml`, updating the
`tunnel` id and `credentials-file` path to match the newly created tunnel.

Install as a Windows service (run from an elevated PowerShell/cmd):

```powershell
cloudflared service install
```

`cloudflared service install` resets the service's config to a stub with no ingress rules,
and under the `LocalSystem` account it fails to auto-discover the real config, crash-looping
on start. Point it at the real config explicitly instead (a `.bat` file sidesteps PowerShell's
native-argument quoting issues with the nested quotes below):

```bat
sc config Cloudflared binPath= "\"C:\Program Files (x86)\cloudflared\cloudflared.exe\" --config \"C:\Users\prave\.cloudflared\config.yml\" tunnel run"
net stop Cloudflared
net start Cloudflared
```

Verify: `Get-Service Cloudflared` should show `Running`, and
`curl https://api.mrgreenbowls.com/api/menu` should return live JSON.
