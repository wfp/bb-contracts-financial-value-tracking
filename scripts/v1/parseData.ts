import path from "path";
import fs from "fs-extra";
import parse from "csv-parse";

const parseOrganizationData = async (dataDirpath: string): Promise<any> => {
	const beneficiariesFilepath = path.resolve(dataDirpath, "beneficiaries.csv");
	const vendorsFilepath = path.resolve(dataDirpath, "vendors.csv");
	const beneficiariesAddresses = [];
	const vendorsAddresses = [];
	const rsB = fs.createReadStream(beneficiariesFilepath);
	const parserB = parse({ columns: true });
	rsB.pipe(parserB);
	for await (const address of parserB) {
		beneficiariesAddresses.push(address.blockchain_address);
	}

	const rsV = fs.createReadStream(vendorsFilepath);
	const parserV = parse({ columns: true });
	rsV.pipe(parserV);
	for await (const address of parserV) {
		vendorsAddresses.push(address.blockchain_address);
	}
	return { beneficiariesAddresses, vendorsAddresses };
};

export async function getOrgData(): Promise<any> {
	return await parseOrganizationData(path.resolve(__dirname, "../../data/unw"));
}
