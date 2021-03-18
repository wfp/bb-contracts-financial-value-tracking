import { ethers } from 'ethers';
import {getSigner} from './helpers'
import Web3 from 'web3'
const ethersIntegration = async () => {
	const network: ethers.providers.Network = {
		name: "dev",
		chainId: 1337,
		ensAddress: "0x3ab96E0d60d24aD77a9eE8857cC5cB508B2D7a41",
	}

	const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545", network)
	const name = "AcCesS-control.contracts"
	const resolved = await provider.resolveName(name);
	console.log({name, resolved})
}

ethersIntegration()

