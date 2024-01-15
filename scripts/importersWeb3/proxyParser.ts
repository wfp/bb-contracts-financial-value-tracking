const csv = require('csv-parser')
const fs = require('fs')
import { writeFileSync } from 'fs';
const raw: any = []

fs.createReadStream('../../data/beneficiaries.csv')
  .pipe(csv())
  .on('data', (data: any) => {raw.push(data)})
  .on('end', () => {
	const objData: any = []
	const obj: any = {}
	raw.map((x: any) => {
		const proxy = x.proxy_contract_address
		obj[`${proxy}`] = x.blockchain_address
	})
	objData.push(obj)
	writeFileSync(`./proxyMapping.json`, JSON.stringify(Array.from(objData)));
  });
