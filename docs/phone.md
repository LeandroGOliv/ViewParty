# Testing on a phone

`localhost` on a phone is the phone itself, and browsers only allow the camera on
HTTPS. This mode opens the development app to the local network, over HTTPS.

```sh
pnpm dev:phone
```

It prints the address to open, prepares a certificate for it in `.phone` (90 days, not
committed), and restarts LiveKit so that the phone can receive video. Use it only on a
network you trust: the development keys of LiveKit are public.

If it chooses the wrong address, as with a VPN, set `PHONE_ADDRESS` to the address of the
computer in the network of the phone. Changing address makes another certificate.

## Trusting the certificate

Open the `authority.crt` address that the command prints, and accept the warning.

- **iPhone**: allow the download. In Settings, open the downloaded profile and install it.
  Then, in General, About, Certificate Trust Settings, turn it on.
- **Android**: in the security settings, look for installing a CA certificate, and choose
  the file. Chrome also lets you go on past the warning without installing.

Remove it from the phone when you finish testing.

## If the phone does not open the page

Windows may be blocking it. Allow Node.js in the firewall for private networks, and check
that the network of the computer is set as private. Video uses ports 7881 (TCP) and 7882
(UDP) of Docker.

## Closing it

Stop it with `Ctrl+C`, and run `pnpm livekit` to take LiveKit out of the network. If a port
is still in use, run `pnpm livekit:stop`, wait some seconds and start it again.

## Android by USB

With USB debugging on and `adb` installed, `localhost` can reach the computer without a
certificate. This was not tested yet:

```sh
adb reverse tcp:5173 tcp:5173
adb reverse tcp:7880 tcp:7880
adb reverse tcp:7881 tcp:7881
```

Then run `pnpm livekit` and `pnpm dev`, and open <http://localhost:5173> on the phone.
