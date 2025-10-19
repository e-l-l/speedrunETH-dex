import { HardhatRuntimeEnvironment } from "hardhat/types";
import { DeployFunction } from "hardhat-deploy/types";
import { DEX } from "../typechain-types/contracts/DEX";
import { Balloons } from "../typechain-types/contracts/Balloons";

/**
 * Deploys a contract named "YourContract" using the deployer account and
 * constructor arguments set to the deployer address
 *
 * @param hre HardhatRuntimeEnvironment object.
 */
const deployYourContract: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  /*
    On localhost, the deployer account is the one that comes with Hardhat, which is already funded.

    When deploying to live networks (e.g `yarn deploy --network sepolia`), the deployer account
    should have sufficient balance to pay for the gas fees for contract creation.

    You can generate a random account with `yarn generate` which will fill DEPLOYER_PRIVATE_KEY
    with a random private key in the .env file (then used on hardhat.config.ts)
    You can run the `yarn account` command to check your balance in every network.
  */
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  await deploy("Balloons", {
    from: deployer,
    // Contract constructor arguments
    //args: [deployer],
    log: true,
    // autoMine: can be passed to the deploy function to make the deployment process faster on local networks by
    // automatically mining the contract deployment transaction. There is no effect on live networks.
    autoMine: true,
  });
  // Get the deployed contract
  // const yourContract = await hre.ethers.getContract("YourContract", deployer);
  const balloons: Balloons = await hre.ethers.getContract("Balloons", deployer);
  const balloonsAddress = await balloons.getAddress();

  await deploy("DEX", {
    from: deployer,
    // Contract constructor arguments
    args: [balloonsAddress],
    log: true,
    // autoMine: can be passed to the deploy function to make the deployment process faster on local networks by
    // automatically mining the contract deployment transaction. There is no effect on live networks.
    autoMine: true,
  });

  const dex = (await hre.ethers.getContract("DEX", deployer)) as DEX;
  const dexAddress = await dex.getAddress();

  // Check if DEX is already initialized
  const totalLiquidity = await dex.totalLiquidity();

  if (totalLiquidity === 0n) {
    console.log("DEX not initialized, proceeding with initialization...");

    // Determine init amount based on network
    const isLocalNetwork = hre.network.name === "localhost" || hre.network.name === "hardhat";
    const initAmount = isLocalNetwork ? "5" : "0.01"; // Use 0.01 ETH for testnets, 5 ETH for local

    console.log(`Initializing DEX with ${initAmount} ETH...`);

    // paste in your front-end address here to get 10 balloons on deploy:
    const frontendAddress = "0x55dd9eCe21E0CFc7da0828fa24FE8835D8CF0fA6";
    try {
      console.log(`Transferring 10 balloons to ${frontendAddress}...`);
      await balloons.transfer(frontendAddress, hre.ethers.parseEther("10"));
    } catch (error) {
      console.log("Failed to transfer balloons (may be already transferred or insufficient balance):", error);
    }

    console.log("Approving DEX (" + dexAddress + ") to take Balloons from main account...");
    await balloons.approve(dexAddress, hre.ethers.parseEther("100"));

    console.log("INIT exchange...");
    await dex.init(hre.ethers.parseEther(initAmount), {
      value: hre.ethers.parseEther(initAmount),
      gasLimit: 200000,
    });
    console.log("✅ DEX initialized successfully!");
  } else {
    console.log("✅ DEX already initialized with liquidity:", hre.ethers.formatEther(totalLiquidity));
  }
};

export default deployYourContract;

// Tags are useful if you have multiple deploy files and only want to run one of them.
// e.g. yarn deploy --tags YourContract
deployYourContract.tags = ["Balloons", "DEX"];
