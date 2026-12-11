# Blockchain proof of authenticity

Only a SHA-256 fingerprint of each passport is written to the chain (a tiny contract,
`contracts/PassportRegistry.sol`). No business data goes on chain. Lenders open
`/verify/<passport id>` (no sign-in) to see whether a passport is genuine and unedited.

How a check works: the backend rebuilds the fingerprint from the stored passport record,
compares it with the stored hash, then with the hash the chain holds. Edit the score in the
database and it no longer matches; rewrite the hash too and the chain still disagrees.

Anchoring is optional. With no `BLOCKCHAIN_*` variables the app works as before, passports
just aren't anchored.

## Try it on your own machine (no accounts, no coins)

```
cd blockchain
npm install
npm test                      # contract tests
npm run node                  # leave running: a local test chain on :8545
npm run deploy:local          # in a second window: prints the contract address
```
Backend window, before `.\mvnw.cmd spring-boot:run`:
```
$env:BLOCKCHAIN_RPC_URL = "http://127.0.0.1:8545"
$env:BLOCKCHAIN_CONTRACT = "<address printed by deploy:local>"
$env:BLOCKCHAIN_PRIVATE_KEY = "<the Private Key of 'Account #0' shown by npm run node>"
```
That key is public and only works on the local chain. The local chain forgets everything when
you stop it, so passports issued before a restart will show as not found on chain.

## Public test network (Base Sepolia, free test coins)

1. `npm run wallet` makes a throwaway wallet and prints the address and key. No MetaMask needed.
   Put the key in environment variables only, never in a file.
2. Paste the address into a Base Sepolia faucet to get free test coins.
3. Deploy (PowerShell):
```
$env:TESTNET_RPC_URL = "https://sepolia.base.org"
$env:DEPLOYER_PRIVATE_KEY = "<key from npm run wallet>"
npm run deploy:testnet
```
4. Backend window:
```
$env:BLOCKCHAIN_RPC_URL = "https://sepolia.base.org"
$env:BLOCKCHAIN_PRIVATE_KEY = "<same key>"
$env:BLOCKCHAIN_CONTRACT = "<address printed by deploy:testnet>"
$env:BLOCKCHAIN_NETWORK_NAME = "Base Sepolia"
$env:BLOCKCHAIN_EXPLORER_TX_URL = "https://sepolia.basescan.org/tx/"
```
The wallet that deployed the contract is the only one that can write to it, so the backend
must use the same key.
