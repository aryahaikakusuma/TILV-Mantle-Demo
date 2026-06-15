import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const deploymentPath = path.join(__dirname, "../deployment.json");
  if (!fs.existsSync(deploymentPath)) {
    throw new Error("deployment.json not found! Deploy contracts first.");
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  const controllerAddress = deployment.contracts.agentController;
  const agentSignerAddress = deployment.agentSigner;

  const [owner] = await ethers.getSigners();
  console.log("Owner/Deployer Address:", owner.address);
  console.log("Owner Balance:", ethers.formatEther(await ethers.provider.getBalance(owner.address)), "MNT");

  // 1. Get AgentController instance
  const controller = await ethers.getContractAt("AgentController", controllerAddress, owner);

  // 2. Set cooldown to 10 seconds
  console.log("\nSetting rebalance cooldown to 10 seconds...");
  const txCooldown = await controller.setCooldown(10);
  console.log("Tx hash:", txCooldown.hash);
  await txCooldown.wait();
  console.log("Cooldown successfully updated to:", (await controller.cooldownPeriod()).toString(), "seconds");

  // 3. Fund Agent Signer Wallet with some gas (10 MNT)
  console.log(`\nChecking balance of agentSigner (${agentSignerAddress})...`);
  const agentBalance = await ethers.provider.getBalance(agentSignerAddress);
  console.log("Current agent balance:", ethers.formatEther(agentBalance), "MNT");

  if (agentBalance < ethers.parseEther("5")) {
    console.log("Funding agentSigner with 10 MNT for gas...");
    const txFund = await owner.sendTransaction({
      to: agentSignerAddress,
      value: ethers.parseEther("10.0"),
    });
    console.log("Tx hash:", txFund.hash);
    await txFund.wait();
    console.log("Funded! New agent balance:", ethers.formatEther(await ethers.provider.getBalance(agentSignerAddress)), "MNT");
  } else {
    console.log("Agent already has sufficient gas balance.");
  }

  console.log("\nDemo Configuration Complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
