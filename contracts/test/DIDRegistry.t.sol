// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {DIDRegistry} from "../src/DIDRegistry.sol";

contract DIDRegistryTest is Test {
    DIDRegistry public registry;

    address public alice = address(0x1);
    address public bob = address(0x2);
    address public charlie = address(0x3);

    bytes32 public constant SIGNER_DELEGATE = keccak256("sigAuth");
    bytes32 public constant VERI_KEY_DELEGATE = keccak256("veriKey");
    bytes32 public constant SERVICE_ATTR = keccak256("did/svc/example");

    event DIDOwnerChanged(address indexed identity, address owner, uint256 previousChange);
    event DIDDelegateChanged(
        address indexed identity,
        bytes32 delegateType,
        address delegate,
        uint256 validTo,
        uint256 previousChange
    );
    event DIDAttributeChanged(
        address indexed identity,
        bytes32 name,
        bytes value,
        uint256 validTo,
        uint256 previousChange
    );

    function setUp() public {
        registry = new DIDRegistry();
        vm.label(alice, "Alice");
        vm.label(bob, "Bob");
        vm.label(charlie, "Charlie");
    }

    // ============ Identity Owner Tests ============

    function test_IdentityOwnerDefaultsToItself() public view {
        assertEq(registry.identityOwner(alice), alice);
        assertEq(registry.identityOwner(bob), bob);
    }

    function test_ChangeOwner() public {
        vm.prank(alice);
        vm.expectEmit(true, false, false, true);
        emit DIDOwnerChanged(alice, bob, 0);

        registry.changeOwner(alice, bob);

        assertEq(registry.identityOwner(alice), bob);
    }

    function test_ChangeOwnerOnlyByOwner() public {
        vm.prank(bob);
        vm.expectRevert("DIDRegistry: not owner");
        registry.changeOwner(alice, charlie);
    }

    function test_ChangeOwnerChain() public {
        // Alice transfers to Bob
        vm.prank(alice);
        registry.changeOwner(alice, bob);
        assertEq(registry.identityOwner(alice), bob);

        // Bob transfers to Charlie
        vm.prank(bob);
        registry.changeOwner(alice, charlie);
        assertEq(registry.identityOwner(alice), charlie);

        // Alice can no longer change owner
        vm.prank(alice);
        vm.expectRevert("DIDRegistry: not owner");
        registry.changeOwner(alice, alice);
    }

    // ============ Delegate Tests ============

    function test_AddDelegate() public {
        uint256 validity = 1 days;

        vm.prank(alice);
        registry.addDelegate(alice, SIGNER_DELEGATE, bob, validity);

        assertTrue(registry.validDelegate(alice, SIGNER_DELEGATE, bob));
    }

    function test_DelegateExpires() public {
        uint256 validity = 1 days;

        vm.prank(alice);
        registry.addDelegate(alice, SIGNER_DELEGATE, bob, validity);

        // Before expiry
        assertTrue(registry.validDelegate(alice, SIGNER_DELEGATE, bob));

        // After expiry
        vm.warp(block.timestamp + validity + 1);
        assertFalse(registry.validDelegate(alice, SIGNER_DELEGATE, bob));
    }

    function test_RevokeDelegate() public {
        uint256 validity = 1 days;

        vm.prank(alice);
        registry.addDelegate(alice, SIGNER_DELEGATE, bob, validity);
        assertTrue(registry.validDelegate(alice, SIGNER_DELEGATE, bob));

        vm.prank(alice);
        registry.revokeDelegate(alice, SIGNER_DELEGATE, bob);
        assertFalse(registry.validDelegate(alice, SIGNER_DELEGATE, bob));
    }

    function test_AddDelegateOnlyByOwner() public {
        vm.prank(bob);
        vm.expectRevert("DIDRegistry: not owner");
        registry.addDelegate(alice, SIGNER_DELEGATE, charlie, 1 days);
    }

    function test_MultipleDelegateTypes() public {
        vm.startPrank(alice);
        registry.addDelegate(alice, SIGNER_DELEGATE, bob, 1 days);
        registry.addDelegate(alice, VERI_KEY_DELEGATE, charlie, 1 days);
        vm.stopPrank();

        assertTrue(registry.validDelegate(alice, SIGNER_DELEGATE, bob));
        assertTrue(registry.validDelegate(alice, VERI_KEY_DELEGATE, charlie));
        assertFalse(registry.validDelegate(alice, SIGNER_DELEGATE, charlie));
        assertFalse(registry.validDelegate(alice, VERI_KEY_DELEGATE, bob));
    }

    // ============ Attribute Tests ============

    function test_SetAttribute() public {
        bytes memory value = abi.encodePacked("https://example.com/did/service");
        uint256 validity = 365 days;

        vm.prank(alice);
        vm.expectEmit(true, false, false, true);
        emit DIDAttributeChanged(alice, SERVICE_ATTR, value, block.timestamp + validity, 0);

        registry.setAttribute(alice, SERVICE_ATTR, value, validity);

        assertEq(registry.changed(alice), block.number);
    }

    function test_RevokeAttribute() public {
        bytes memory value = abi.encodePacked("https://example.com/did/service");

        vm.prank(alice);
        registry.setAttribute(alice, SERVICE_ATTR, value, 365 days);

        uint256 previousChange = registry.changed(alice);

        vm.prank(alice);
        vm.expectEmit(true, false, false, true);
        emit DIDAttributeChanged(alice, SERVICE_ATTR, value, 0, previousChange);

        registry.revokeAttribute(alice, SERVICE_ATTR, value);
    }

    function test_SetAttributeOnlyByOwner() public {
        bytes memory value = abi.encodePacked("https://example.com/did/service");

        vm.prank(bob);
        vm.expectRevert("DIDRegistry: not owner");
        registry.setAttribute(alice, SERVICE_ATTR, value, 365 days);
    }

    // ============ Changed Block Tests ============

    function test_ChangedTracksLastModification() public {
        assertEq(registry.changed(alice), 0);

        vm.prank(alice);
        registry.changeOwner(alice, bob);
        uint256 change1 = registry.changed(alice);
        assertEq(change1, block.number);

        vm.roll(block.number + 10);

        vm.prank(bob);
        registry.addDelegate(alice, SIGNER_DELEGATE, charlie, 1 days);
        uint256 change2 = registry.changed(alice);
        assertEq(change2, block.number);
        assertTrue(change2 > change1);
    }

    // ============ Nonce Tests ============

    function test_NonceStartsAtZero() public view {
        assertEq(registry.nonce(alice), 0);
    }

    // ============ Fuzz Tests ============

    function testFuzz_AddDelegate(address identity, address delegate, uint256 validity) public {
        vm.assume(identity != address(0));
        vm.assume(delegate != address(0));
        vm.assume(validity > 0 && validity < type(uint256).max - block.timestamp);

        vm.prank(identity);
        registry.addDelegate(identity, SIGNER_DELEGATE, delegate, validity);

        assertTrue(registry.validDelegate(identity, SIGNER_DELEGATE, delegate));
    }

    function testFuzz_ChangeOwner(address identity, address newOwner) public {
        vm.assume(identity != address(0));
        vm.assume(newOwner != address(0));

        vm.prank(identity);
        registry.changeOwner(identity, newOwner);

        assertEq(registry.identityOwner(identity), newOwner);
    }
}
