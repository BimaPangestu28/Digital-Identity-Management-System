// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {DIDRegistry} from "../src/DIDRegistry.sol";
import {IssuerRegistry} from "../src/IssuerRegistry.sol";
import {CredentialRegistry} from "../src/CredentialRegistry.sol";

/**
 * @title Deploy
 * @notice Deployment script for the Digital Identity Management System
 *
 * Usage:
 *   # Deploy to local anvil
 *   forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast
 *
 *   # Deploy to Polygon Amoy testnet
 *   forge script script/Deploy.s.sol --rpc-url $POLYGON_AMOY_RPC_URL --broadcast --verify
 *
 *   # Deploy to Polygon mainnet
 *   forge script script/Deploy.s.sol --rpc-url $POLYGON_RPC_URL --broadcast --verify
 */
contract Deploy is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("Deploying contracts with deployer:", deployer);
        console.log("Deployer balance:", deployer.balance);

        vm.startBroadcast(deployerPrivateKey);

        // 1. Deploy DIDRegistry
        DIDRegistry didRegistry = new DIDRegistry();
        console.log("DIDRegistry deployed at:", address(didRegistry));

        // 2. Deploy IssuerRegistry with deployer as admin
        IssuerRegistry issuerRegistry = new IssuerRegistry(deployer);
        console.log("IssuerRegistry deployed at:", address(issuerRegistry));

        // 3. Deploy CredentialRegistry with IssuerRegistry reference
        CredentialRegistry credentialRegistry = new CredentialRegistry(address(issuerRegistry));
        console.log("CredentialRegistry deployed at:", address(credentialRegistry));

        vm.stopBroadcast();

        // Log deployment summary
        console.log("\n=== Deployment Summary ===");
        console.log("DIDRegistry:        ", address(didRegistry));
        console.log("IssuerRegistry:     ", address(issuerRegistry));
        console.log("CredentialRegistry: ", address(credentialRegistry));
        console.log("Admin:              ", deployer);
    }
}

/**
 * @title DeployLocal
 * @notice Deployment script for local development with test data
 */
contract DeployLocal is Script {
    function run() external {
        // Use default anvil private key for local testing
        uint256 deployerPrivateKey = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;
        address deployer = vm.addr(deployerPrivateKey);

        console.log("Deploying to local network with deployer:", deployer);

        vm.startBroadcast(deployerPrivateKey);

        // Deploy all contracts
        DIDRegistry didRegistry = new DIDRegistry();
        IssuerRegistry issuerRegistry = new IssuerRegistry(deployer);
        CredentialRegistry credentialRegistry = new CredentialRegistry(address(issuerRegistry));

        // Add a test issuer
        string[] memory credentialTypes = new string[](3);
        credentialTypes[0] = "UniversityDegree";
        credentialTypes[1] = "EmploymentCredential";
        credentialTypes[2] = "GovernmentID";

        issuerRegistry.addIssuer(
            deployer,
            "Test University",
            "did:ethr:polygon:0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            credentialTypes
        );

        vm.stopBroadcast();

        console.log("\n=== Local Deployment Summary ===");
        console.log("DIDRegistry:        ", address(didRegistry));
        console.log("IssuerRegistry:     ", address(issuerRegistry));
        console.log("CredentialRegistry: ", address(credentialRegistry));
        console.log("Test Issuer:        ", deployer);
    }
}
