import { ethers } from 'ethers';
import Web3 from 'web3'

const ensAddress = "0x2E831f00B4D509d644E5ACe41975F71F29358513"
const name = "AcCesS-control.contracts"

const ethersIntegration = async () => {
	const network: ethers.providers.Network = {
		name: "dev",
		chainId: 1337,
		ensAddress
	}

	const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545", network)
	const resolved = await provider.resolveName(name);
	console.log("ethers", {name, resolved})
}

ethersIntegration()

const web3Integration = async () => {
	const web3 =  new Web3("http://localhost:8545")
	web3.eth.ens.registryAddress = ensAddress
	const address = await web3.eth.ens.getAddress(name)
	console.log("web3", {name, address})
}
web3Integration()
