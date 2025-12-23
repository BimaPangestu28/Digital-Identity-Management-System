// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {CredentialRegistry, ICredentialRegistry} from "../src/CredentialRegistry.sol";
import {IssuerRegistry} from "../src/IssuerRegistry.sol";

contract CredentialRegistryTest is Test {
    CredentialRegistry public credentialRegistry;
    IssuerRegistry public issuerRegistry;

    address public admin = address(0x1);
    address public issuer = address(0x2);
    address public holder = address(0x3);
    address public verifier = address(0x4);
    address public nonIssuer = address(0x5);

    bytes32 public constant CREDENTIAL_HASH_1 = keccak256("credential1");
    bytes32 public constant CREDENTIAL_HASH_2 = keccak256("credential2");
    bytes32 public constant CREDENTIAL_HASH_3 = keccak256("credential3");

    string public constant DEGREE_TYPE = "UniversityDegree";

    event CredentialRegistered(
        bytes32 indexed credentialHash,
        address indexed issuer,
        address indexed holder,
        uint256 issuedAt,
        uint256 expiresAt
    );
    event CredentialRevoked(bytes32 indexed credentialHash, address indexed issuer, uint256 revokedAt);

    function setUp() public {
        vm.startPrank(admin);

        // Deploy IssuerRegistry
        issuerRegistry = new IssuerRegistry(admin);

        // Deploy CredentialRegistry
        credentialRegistry = new CredentialRegistry(address(issuerRegistry));

        // Add issuer
        string[] memory types = new string[](1);
        types[0] = DEGREE_TYPE;
        issuerRegistry.addIssuer(issuer, "Test University", "did:ethr:polygon:0x123", types);

        vm.stopPrank();

        vm.label(admin, "Admin");
        vm.label(issuer, "Issuer");
        vm.label(holder, "Holder");
        vm.label(verifier, "Verifier");
        vm.label(nonIssuer, "NonIssuer");
    }

    // ============ Registration Tests ============

    function test_RegisterCredential() public {
        uint256 expiresAt = block.timestamp + 365 days;

        vm.prank(issuer);
        vm.expectEmit(true, true, true, true);
        emit CredentialRegistered(CREDENTIAL_HASH_1, issuer, holder, block.timestamp, expiresAt);

        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, expiresAt);

        assertTrue(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_1));
        assertEq(credentialRegistry.totalCredentials(), 1);
    }

    function test_RegisterCredentialWithNoExpiry() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        assertTrue(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_1));

        ICredentialRegistry.CredentialRecord memory record = credentialRegistry.getCredentialRecord(CREDENTIAL_HASH_1);
        assertEq(record.expiresAt, 0);
    }

    function test_RegisterCredentialRevertsIfNotIssuer() public {
        vm.prank(nonIssuer);
        vm.expectRevert(CredentialRegistry.NotAuthorizedIssuer.selector);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);
    }

    function test_RegisterCredentialRevertsIfAlreadyExists() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        vm.prank(issuer);
        vm.expectRevert(CredentialRegistry.CredentialAlreadyExists.selector);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);
    }

    function test_RegisterCredentialRevertsWithInvalidExpiry() public {
        // Warp to a future time so pastTime is not 0
        vm.warp(1000);
        uint256 pastTime = block.timestamp - 1;

        vm.prank(issuer);
        vm.expectRevert(CredentialRegistry.InvalidExpirationTime.selector);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, pastTime);
    }

    function test_RegisterCredentialBatch() public {
        bytes32[] memory hashes = new bytes32[](3);
        hashes[0] = CREDENTIAL_HASH_1;
        hashes[1] = CREDENTIAL_HASH_2;
        hashes[2] = CREDENTIAL_HASH_3;

        address[] memory holders = new address[](3);
        holders[0] = holder;
        holders[1] = holder;
        holders[2] = holder;

        uint256[] memory expiresAts = new uint256[](3);
        expiresAts[0] = block.timestamp + 365 days;
        expiresAts[1] = block.timestamp + 365 days;
        expiresAts[2] = 0;

        vm.prank(issuer);
        credentialRegistry.registerCredentialBatch(hashes, holders, expiresAts);

        assertEq(credentialRegistry.totalCredentials(), 3);
        assertTrue(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_1));
        assertTrue(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_2));
        assertTrue(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_3));
    }

    function test_RegisterCredentialBatchRevertsWithMismatchedArrays() public {
        bytes32[] memory hashes = new bytes32[](2);
        hashes[0] = CREDENTIAL_HASH_1;
        hashes[1] = CREDENTIAL_HASH_2;

        address[] memory holders = new address[](1);
        holders[0] = holder;

        uint256[] memory expiresAts = new uint256[](2);
        expiresAts[0] = 0;
        expiresAts[1] = 0;

        vm.prank(issuer);
        vm.expectRevert(CredentialRegistry.ArrayLengthMismatch.selector);
        credentialRegistry.registerCredentialBatch(hashes, holders, expiresAts);
    }

    // ============ Revocation Tests ============

    function test_RevokeCredential() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        vm.prank(issuer);
        vm.expectEmit(true, true, false, true);
        emit CredentialRevoked(CREDENTIAL_HASH_1, issuer, block.timestamp);

        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);

        assertFalse(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_1));
        assertEq(
            uint256(credentialRegistry.getCredentialStatus(CREDENTIAL_HASH_1)),
            uint256(ICredentialRegistry.CredentialStatus.Revoked)
        );
    }

    function test_RevokeCredentialRevertsIfNotFound() public {
        vm.prank(issuer);
        vm.expectRevert(CredentialRegistry.CredentialNotFound.selector);
        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);
    }

    function test_RevokeCredentialRevertsIfNotIssuer() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        // Add another issuer
        vm.prank(admin);
        string[] memory types = new string[](1);
        types[0] = DEGREE_TYPE;
        issuerRegistry.addIssuer(nonIssuer, "Other Issuer", "did:other", types);

        // Try to revoke with different issuer
        vm.prank(nonIssuer);
        vm.expectRevert(CredentialRegistry.NotCredentialIssuer.selector);
        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);
    }

    function test_RevokeCredentialRevertsIfAlreadyRevoked() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        vm.prank(issuer);
        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);

        vm.prank(issuer);
        vm.expectRevert(CredentialRegistry.CredentialAlreadyRevoked.selector);
        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);
    }

    function test_RevokeCredentialBatch() public {
        bytes32[] memory hashes = new bytes32[](2);
        hashes[0] = CREDENTIAL_HASH_1;
        hashes[1] = CREDENTIAL_HASH_2;

        address[] memory holders = new address[](2);
        holders[0] = holder;
        holders[1] = holder;

        uint256[] memory expiresAts = new uint256[](2);
        expiresAts[0] = 0;
        expiresAts[1] = 0;

        vm.prank(issuer);
        credentialRegistry.registerCredentialBatch(hashes, holders, expiresAts);

        vm.prank(issuer);
        credentialRegistry.revokeCredentialBatch(hashes);

        assertFalse(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_1));
        assertFalse(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_2));
    }

    // ============ Status Tests ============

    function test_GetCredentialStatus_NotFound() public view {
        assertEq(
            uint256(credentialRegistry.getCredentialStatus(CREDENTIAL_HASH_1)),
            uint256(ICredentialRegistry.CredentialStatus.NotFound)
        );
    }

    function test_GetCredentialStatus_Active() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, block.timestamp + 365 days);

        assertEq(
            uint256(credentialRegistry.getCredentialStatus(CREDENTIAL_HASH_1)),
            uint256(ICredentialRegistry.CredentialStatus.Active)
        );
    }

    function test_GetCredentialStatus_Expired() public {
        uint256 expiresAt = block.timestamp + 1 days;

        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, expiresAt);

        // Warp past expiry
        vm.warp(expiresAt + 1);

        assertEq(
            uint256(credentialRegistry.getCredentialStatus(CREDENTIAL_HASH_1)),
            uint256(ICredentialRegistry.CredentialStatus.Expired)
        );
        assertFalse(credentialRegistry.isCredentialValid(CREDENTIAL_HASH_1));
    }

    function test_GetCredentialStatus_Revoked() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        vm.prank(issuer);
        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);

        assertEq(
            uint256(credentialRegistry.getCredentialStatus(CREDENTIAL_HASH_1)),
            uint256(ICredentialRegistry.CredentialStatus.Revoked)
        );
    }

    // ============ View Function Tests ============

    function test_GetCredentialRecord() public {
        uint256 expiresAt = block.timestamp + 365 days;

        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, expiresAt);

        ICredentialRegistry.CredentialRecord memory record = credentialRegistry.getCredentialRecord(CREDENTIAL_HASH_1);

        assertEq(record.issuer, issuer);
        assertEq(record.holder, holder);
        assertEq(record.issuedAt, block.timestamp);
        assertEq(record.expiresAt, expiresAt);
        assertFalse(record.revoked);
        assertEq(record.revokedAt, 0);
    }

    function test_GetIssuer() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        assertEq(credentialRegistry.getIssuer(CREDENTIAL_HASH_1), issuer);
    }

    function test_GetHolder() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        assertEq(credentialRegistry.getHolder(CREDENTIAL_HASH_1), holder);
    }

    function test_VerifyCredential() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        assertTrue(credentialRegistry.verifyCredential(CREDENTIAL_HASH_1, issuer, holder));
        assertFalse(credentialRegistry.verifyCredential(CREDENTIAL_HASH_1, issuer, nonIssuer));
        assertFalse(credentialRegistry.verifyCredential(CREDENTIAL_HASH_1, nonIssuer, holder));
    }

    function test_VerifyCredentialReturnsFalseIfNotActive() public {
        vm.prank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);

        vm.prank(issuer);
        credentialRegistry.revokeCredential(CREDENTIAL_HASH_1);

        assertFalse(credentialRegistry.verifyCredential(CREDENTIAL_HASH_1, issuer, holder));
    }

    function test_GetIssuerCredentials() public {
        vm.startPrank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_2, holder, 0);
        vm.stopPrank();

        bytes32[] memory credentials = credentialRegistry.getIssuerCredentials(issuer);
        assertEq(credentials.length, 2);
        assertEq(credentials[0], CREDENTIAL_HASH_1);
        assertEq(credentials[1], CREDENTIAL_HASH_2);
    }

    function test_GetHolderCredentials() public {
        vm.startPrank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_2, holder, 0);
        vm.stopPrank();

        bytes32[] memory credentials = credentialRegistry.getHolderCredentials(holder);
        assertEq(credentials.length, 2);
    }

    function test_GetIssuerCredentialCount() public {
        vm.startPrank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_2, holder, 0);
        vm.stopPrank();

        assertEq(credentialRegistry.getIssuerCredentialCount(issuer), 2);
    }

    function test_GetHolderCredentialCount() public {
        vm.startPrank(issuer);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_1, holder, 0);
        credentialRegistry.registerCredential(CREDENTIAL_HASH_2, holder, 0);
        vm.stopPrank();

        assertEq(credentialRegistry.getHolderCredentialCount(holder), 2);
    }

    // ============ Fuzz Tests ============

    function testFuzz_RegisterCredential(bytes32 credentialHash, address _holder, uint256 validity) public {
        vm.assume(_holder != address(0));
        vm.assume(validity > 0 && validity < type(uint256).max - block.timestamp);

        uint256 expiresAt = block.timestamp + validity;

        vm.prank(issuer);
        credentialRegistry.registerCredential(credentialHash, _holder, expiresAt);

        assertTrue(credentialRegistry.isCredentialValid(credentialHash));
        assertEq(credentialRegistry.getIssuer(credentialHash), issuer);
        assertEq(credentialRegistry.getHolder(credentialHash), _holder);
    }
}
