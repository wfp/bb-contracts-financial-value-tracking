# Smart Contracts Deployment

## Overview



## Setup

Install the dependencies (add `sudo` if necessary):
```bash
apt update
apt install -y build-essential git make gcc g++ python3-dev curl ca-certificates curl gnupg

# NodeJS
mkdir -p /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg

NODE_MAJOR=18
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_$NODE_MAJOR.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list

apt update
apt install -y nodejs
```

Clone the repository (branch `v3.1`) and set it up:
```bash
git clone -b v3.1 https://worldfoodprogramme@dev.azure.com/worldfoodprogramme/BuildingBlocks/_git/BB-Smartcontracts

cd BB-Smartcontracts

npm i
```

## Setting network endpoint:
- Add a network (eg `local`) to the `networks` key of Hardhat's [config](../../hardhat.config.ts) file:
```
local: {
    url: "http://0.0.0.0:8545",
    accounts: [],
},
```

## Setting Deployer's Private Key and Admin Address
```
export DEPLOYER_KEY='0x...'
export ADMIN_ADDR='0x...'
```

## Deploying
```bash
npx hardhat run scripts/deployment/run.ts --network local
```

## [EXTRA] Workflow Example

We should see something like this in the terminal:
```

export DEPLOYER_KEY='0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342'
export ADMIN_ADDR='0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac'

npx hardhat run scripts/deployment/run.ts --network local

>>

Creating Typechain artifacts in directory typechain for target ethers-v5
Successfully generated Typechain artifacts!
[SystemRegistrar] Deploying contract...
[SystemRegistrar] Deployed at: 0x58eD6D2faa3C8Ff63e327463823d741E84721B6D
[Access         ] Setting roles via grantRole()...
[Organization   ] Creating new 'yem' Organization...
[Organization   ] Deployed at: 0x8d1A91bD4170281DbDA8d8c6291612765e4929f5
[Organization   ] Setting 0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b (deployer) as 'yem' ADMIN...
[Organization   ] authorizingTransfer (b, b)...
[Organization   ] authorizingTransfer (b, v)...
[Organization   ] authorizingTransfer (v, v)...
[Organization   ] authorizingTransfer (v, b)...
[Organization   ] Setting 0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac (adminAddr) as 'yem' ADMIN...
{
  "deployer": "0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b",
  "deployerPK": "0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
  "adminAddress": "0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac",
  "systemRegistrar": "0x58eD6D2faa3C8Ff63e327463823d741E84721B6D",
  "walletFactoryAddress": "0xfd6A3a5F015a59d47273F6f42C0548faeaf30a79",
  "tokenFactoryAddress": "0xA59F286289E2C66609517a6265861b7fa87acdBF",
  "organizationFactoryAddress": "0x03092010458eAe7CAd67Cfb21eE18Cb2Ed2cd0E2",
  "access": "0x1DF4b2CfE29d3D685f9a9c729865B047da7F00F8",
  "orgs": [
    {
      "address": "0x8d1A91bD4170281DbDA8d8c6291612765e4929f5",
      "label": "0xfefdfbc47026bbe7df4638db8b37bfbd9adf6420fc7a3e795b7eddc916dd5d89",
      "name": "yem"
    }
  ]
}
```
