// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IssuerRegistry, IIssuerRegistry} from "../src/IssuerRegistry.sol";

contract IssuerRegistryTest is Test {
    IssuerRegistry public registry;

    address public admin = address(0x1);
    address public issuer1 = address(0x2);
    address public issuer2 = address(0x3);
    address public nonAdmin = address(0x4);

    string public constant ISSUER_NAME = "Test University";
    string public constant ISSUER_DID = "did:ethr:polygon:0x123";
    string public constant DEGREE_TYPE = "UniversityDegree";
    string public constant EMPLOYMENT_TYPE = "EmploymentCredential";

    event IssuerAdded(address indexed issuer, string name, string did, string[] credentialTypes);
    event IssuerRemoved(address indexed issuer);
    event IssuerSuspended(address indexed issuer);
    event IssuerReactivated(address indexed issuer);
    event IssuerUpdated(address indexed issuer, string name, string did);
    event CredentialTypeAdded(address indexed issuer, string credentialType);
    event CredentialTypeRemoved(address indexed issuer, string credentialType);

    function setUp() public {
        vm.prank(admin);
        registry = new IssuerRegistry(admin);

        vm.label(admin, "Admin");
        vm.label(issuer1, "Issuer1");
        vm.label(issuer2, "Issuer2");
        vm.label(nonAdmin, "NonAdmin");
    }

    // ============ Helper Functions ============

    function _getDefaultCredentialTypes() internal pure returns (string[] memory) {
        string[] memory types = new string[](2);
        types[0] = DEGREE_TYPE;
        types[1] = EMPLOYMENT_TYPE;
        return types;
    }

    function _addDefaultIssuer() internal {
        vm.prank(admin);
        registry.addIssuer(issuer1, ISSUER_NAME, ISSUER_DID, _getDefaultCredentialTypes());
    }

    // ============ Constructor Tests ============

    function test_ConstructorSetsAdmin() public view {
        assertTrue(registry.hasRole(registry.DEFAULT_ADMIN_ROLE(), admin));
        assertTrue(registry.hasRole(registry.ISSUER_MANAGER_ROLE(), admin));
    }

    function test_ConstructorRevertsWithZeroAddress() public {
        vm.expectRevert(IssuerRegistry.InvalidAddress.selector);
        new IssuerRegistry(address(0));
    }

    // ============ Add Issuer Tests ============

    function test_AddIssuer() public {
        string[] memory types = _getDefaultCredentialTypes();

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit IssuerAdded(issuer1, ISSUER_NAME, ISSUER_DID, types);

        registry.addIssuer(issuer1, ISSUER_NAME, ISSUER_DID, types);

        assertTrue(registry.isIssuer(issuer1));
        assertEq(registry.getIssuerCount(), 1);
    }

    function test_AddIssuerRevertsIfNotManager() public {
        vm.prank(nonAdmin);
        vm.expectRevert();
        registry.addIssuer(issuer1, ISSUER_NAME, ISSUER_DID, _getDefaultCredentialTypes());
    }

    function test_AddIssuerRevertsWithZeroAddress() public {
        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.InvalidAddress.selector);
        registry.addIssuer(address(0), ISSUER_NAME, ISSUER_DID, _getDefaultCredentialTypes());
    }

    function test_AddIssuerRevertsIfAlreadyExists() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.IssuerAlreadyExists.selector);
        registry.addIssuer(issuer1, "Another Name", "did:other", _getDefaultCredentialTypes());
    }

    function test_AddIssuerRevertsWithEmptyCredentialTypes() public {
        string[] memory emptyTypes = new string[](0);

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.EmptyCredentialTypes.selector);
        registry.addIssuer(issuer1, ISSUER_NAME, ISSUER_DID, emptyTypes);
    }

    // ============ Remove Issuer Tests ============

    function test_RemoveIssuer() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit IssuerRemoved(issuer1);

        registry.removeIssuer(issuer1);

        assertFalse(registry.isIssuer(issuer1));
        assertEq(uint256(registry.getIssuerStatus(issuer1)), uint256(IIssuerRegistry.IssuerStatus.Revoked));
    }

    function test_RemoveIssuerRevertsIfNotFound() public {
        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.IssuerNotFound.selector);
        registry.removeIssuer(issuer1);
    }

    // ============ Suspend/Reactivate Tests ============

    function test_SuspendIssuer() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit IssuerSuspended(issuer1);

        registry.suspendIssuer(issuer1);

        assertFalse(registry.isIssuer(issuer1));
        assertEq(uint256(registry.getIssuerStatus(issuer1)), uint256(IIssuerRegistry.IssuerStatus.Suspended));
    }

    function test_ReactivateIssuer() public {
        _addDefaultIssuer();

        vm.prank(admin);
        registry.suspendIssuer(issuer1);
        assertFalse(registry.isIssuer(issuer1));

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit IssuerReactivated(issuer1);

        registry.reactivateIssuer(issuer1);

        assertTrue(registry.isIssuer(issuer1));
        assertEq(uint256(registry.getIssuerStatus(issuer1)), uint256(IIssuerRegistry.IssuerStatus.Active));
    }

    function test_SuspendRevertsIfNotActive() public {
        _addDefaultIssuer();

        vm.prank(admin);
        registry.suspendIssuer(issuer1);

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.IssuerNotActive.selector);
        registry.suspendIssuer(issuer1);
    }

    function test_ReactivateRevertsIfNotSuspended() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.IssuerNotSuspended.selector);
        registry.reactivateIssuer(issuer1);
    }

    function test_SuspendRevertsIfRevoked() public {
        _addDefaultIssuer();

        vm.prank(admin);
        registry.removeIssuer(issuer1);

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.IssuerRevoked.selector);
        registry.suspendIssuer(issuer1);
    }

    // ============ Update Issuer Tests ============

    function test_UpdateIssuer() public {
        _addDefaultIssuer();

        string memory newName = "Updated University";
        string memory newDid = "did:ethr:polygon:0x456";

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit IssuerUpdated(issuer1, newName, newDid);

        registry.updateIssuer(issuer1, newName, newDid);

        IIssuerRegistry.IssuerRecord memory record = registry.getIssuerRecord(issuer1);
        assertEq(record.name, newName);
        assertEq(record.did, newDid);
    }

    // ============ Credential Type Tests ============

    function test_AddCredentialType() public {
        _addDefaultIssuer();

        string memory newType = "GovernmentID";

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit CredentialTypeAdded(issuer1, newType);

        registry.addCredentialType(issuer1, newType);

        assertTrue(registry.canIssue(issuer1, newType));
    }

    function test_AddCredentialTypeRevertsIfExists() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.CredentialTypeAlreadyExists.selector);
        registry.addCredentialType(issuer1, DEGREE_TYPE);
    }

    function test_RemoveCredentialType() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectEmit(true, false, false, true);
        emit CredentialTypeRemoved(issuer1, DEGREE_TYPE);

        registry.removeCredentialType(issuer1, DEGREE_TYPE);

        assertFalse(registry.canIssue(issuer1, DEGREE_TYPE));
        assertTrue(registry.canIssue(issuer1, EMPLOYMENT_TYPE));
    }

    function test_RemoveCredentialTypeRevertsIfNotFound() public {
        _addDefaultIssuer();

        vm.prank(admin);
        vm.expectRevert(IssuerRegistry.CredentialTypeNotFound.selector);
        registry.removeCredentialType(issuer1, "NonExistent");
    }

    // ============ View Function Tests ============

    function test_CanIssue() public {
        _addDefaultIssuer();

        assertTrue(registry.canIssue(issuer1, DEGREE_TYPE));
        assertTrue(registry.canIssue(issuer1, EMPLOYMENT_TYPE));
        assertFalse(registry.canIssue(issuer1, "NonExistent"));
    }

    function test_CanIssueReturnsFalseIfNotActive() public {
        _addDefaultIssuer();

        vm.prank(admin);
        registry.suspendIssuer(issuer1);

        assertFalse(registry.canIssue(issuer1, DEGREE_TYPE));
    }

    function test_GetCredentialTypes() public {
        _addDefaultIssuer();

        string[] memory types = registry.getCredentialTypes(issuer1);
        assertEq(types.length, 2);
        assertEq(types[0], DEGREE_TYPE);
        assertEq(types[1], EMPLOYMENT_TYPE);
    }

    function test_GetAllIssuers() public {
        _addDefaultIssuer();

        vm.prank(admin);
        registry.addIssuer(issuer2, "Issuer 2", "did:2", _getDefaultCredentialTypes());

        address[] memory issuers = registry.getAllIssuers();
        assertEq(issuers.length, 2);
        assertEq(issuers[0], issuer1);
        assertEq(issuers[1], issuer2);
    }

    function test_GetActiveIssuers() public {
        _addDefaultIssuer();

        vm.prank(admin);
        registry.addIssuer(issuer2, "Issuer 2", "did:2", _getDefaultCredentialTypes());

        vm.prank(admin);
        registry.suspendIssuer(issuer1);

        address[] memory activeIssuers = registry.getActiveIssuers();
        assertEq(activeIssuers.length, 1);
        assertEq(activeIssuers[0], issuer2);
    }

    // ============ Fuzz Tests ============

    function testFuzz_AddIssuer(address issuer, string memory name, string memory did) public {
        vm.assume(issuer != address(0));

        vm.prank(admin);
        registry.addIssuer(issuer, name, did, _getDefaultCredentialTypes());

        assertTrue(registry.isIssuer(issuer));
    }
}
