import { ethers } from "hardhat";

async function main() {
  const network = process.env.HARDHAT_NETWORK || "mantleTestnet";
  console.log(`Deploying BorrowerCashOut to ${network}...\n`);

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "MNT\n");

  const USDT = "0x201EBa5CC46D216Ce6DC03F6a759e8E766e956aE";
  console.log("USDT:", USDT);

  console.log("\nDeploying BorrowerCashOut...");
  const BorrowerCashOut = await ethers.getContractFactory("BorrowerCashOut");
  const cashOut = await BorrowerCashOut.deploy(USDT, {
    gasLimit: 3000000,
    maxFeePerGas: ethers.parseUnits("60", "gwei"),
    maxPriorityFeePerGas: ethers.parseUnits("0.1", "gwei"),
  });
  await cashOut.waitForDeployment();
  const cashOutAddress = await cashOut.getAddress();
  console.log("BorrowerCashOut:", cashOutAddress);

  console.log("\n" + "=".repeat(60));
  console.log("Deployment Complete!");
  console.log("=".repeat(60));
  console.log(`BorrowerCashOut: ${cashOutAddress}`);
  console.log(`Add to .env:`);
  console.log(`BORROWER_CASH_OUT_ADDRESS=${cashOutAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
