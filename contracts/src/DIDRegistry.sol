// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IDIDRegistry} from "./interfaces/IDIDRegistry.sol";

/**
 * @title DIDRegistry
 * @notice ERC-1056 compliant Decentralized Identity Registry
 * @dev Implements the Ethereum DID Registry for managing decentralized identifiers
 *
 * This contract allows:
 * - Any Ethereum address to be a valid DID by default
 * - Ownership transfer of DIDs
 * - Delegate management for key delegation
 * - Attribute management for DID document properties
 * - Meta-transactions via signed messages
 */
contract DIDRegistry is IDIDRegistry {
    // Mapping from identity to owner
    mapping(address => address) public owners;

    // Mapping from identity to delegate type to delegate to validity timestamp
    mapping(address => mapping(bytes32 => mapping(address => uint256))) public delegates;

    // Mapping from identity to last change block number
    mapping(address => uint256) public override changed;

    // Mapping from identity to nonce (for meta-transactions)
    mapping(address => uint256) public override nonce;

    // ============ Modifiers ============

    /**
     * @dev Ensures the caller is the identity owner
     */
    modifier onlyOwner(address identity, address actor) {
        _checkOwner(identity, actor);
        _;
    }

    function _checkOwner(address identity, address actor) internal view {
        require(actor == identityOwner(identity), "DIDRegistry: not owner");
    }

    // ============ View Functions ============

    /**
     * @inheritdoc IDIDRegistry
     */
    function identityOwner(address identity) public view override returns (address) {
        address owner = owners[identity];
        if (owner != address(0)) {
            return owner;
        }
        return identity;
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function validDelegate(
        address identity,
        bytes32 delegateType,
        address delegate
    ) public view override returns (bool) {
        return delegates[identity][delegateType][delegate] > block.timestamp;
    }

    // ============ Owner Management ============

    /**
     * @inheritdoc IDIDRegistry
     */
    function changeOwner(address identity, address newOwner) public override {
        _changeOwner(identity, msg.sender, newOwner);
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function changeOwnerSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        address newOwner
    ) public override {
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0x19),
                bytes1(0x00),
                address(this),
                nonce[identityOwner(identity)],
                identity,
                "changeOwner",
                newOwner
            )
        );
        _changeOwner(identity, _checkSignature(identity, sigV, sigR, sigS, hash), newOwner);
    }

    function _changeOwner(address identity, address actor, address newOwner) internal onlyOwner(identity, actor) {
        owners[identity] = newOwner;
        emit DIDOwnerChanged(identity, newOwner, changed[identity]);
        changed[identity] = block.number;
    }

    // ============ Delegate Management ============

    /**
     * @inheritdoc IDIDRegistry
     */
    function addDelegate(
        address identity,
        bytes32 delegateType,
        address delegate,
        uint256 validity
    ) public override {
        _addDelegate(identity, msg.sender, delegateType, delegate, validity);
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function addDelegateSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 delegateType,
        address delegate,
        uint256 validity
    ) public override {
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0x19),
                bytes1(0x00),
                address(this),
                nonce[identityOwner(identity)],
                identity,
                "addDelegate",
                delegateType,
                delegate,
                validity
            )
        );
        _addDelegate(identity, _checkSignature(identity, sigV, sigR, sigS, hash), delegateType, delegate, validity);
    }

    function _addDelegate(
        address identity,
        address actor,
        bytes32 delegateType,
        address delegate,
        uint256 validity
    ) internal onlyOwner(identity, actor) {
        uint256 validTo = block.timestamp + validity;
        delegates[identity][delegateType][delegate] = validTo;
        emit DIDDelegateChanged(identity, delegateType, delegate, validTo, changed[identity]);
        changed[identity] = block.number;
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function revokeDelegate(address identity, bytes32 delegateType, address delegate) public override {
        _revokeDelegate(identity, msg.sender, delegateType, delegate);
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function revokeDelegateSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 delegateType,
        address delegate
    ) public override {
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0x19),
                bytes1(0x00),
                address(this),
                nonce[identityOwner(identity)],
                identity,
                "revokeDelegate",
                delegateType,
                delegate
            )
        );
        _revokeDelegate(identity, _checkSignature(identity, sigV, sigR, sigS, hash), delegateType, delegate);
    }

    function _revokeDelegate(
        address identity,
        address actor,
        bytes32 delegateType,
        address delegate
    ) internal onlyOwner(identity, actor) {
        delegates[identity][delegateType][delegate] = block.timestamp;
        emit DIDDelegateChanged(identity, delegateType, delegate, block.timestamp, changed[identity]);
        changed[identity] = block.number;
    }

    // ============ Attribute Management ============

    /**
     * @inheritdoc IDIDRegistry
     */
    function setAttribute(
        address identity,
        bytes32 name,
        bytes calldata value,
        uint256 validity
    ) public override {
        _setAttribute(identity, msg.sender, name, value, validity);
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function setAttributeSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 name,
        bytes calldata value,
        uint256 validity
    ) public override {
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0x19),
                bytes1(0x00),
                address(this),
                nonce[identityOwner(identity)],
                identity,
                "setAttribute",
                name,
                value,
                validity
            )
        );
        _setAttribute(identity, _checkSignature(identity, sigV, sigR, sigS, hash), name, value, validity);
    }

    function _setAttribute(
        address identity,
        address actor,
        bytes32 name,
        bytes calldata value,
        uint256 validity
    ) internal onlyOwner(identity, actor) {
        uint256 validTo = block.timestamp + validity;
        emit DIDAttributeChanged(identity, name, value, validTo, changed[identity]);
        changed[identity] = block.number;
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function revokeAttribute(address identity, bytes32 name, bytes calldata value) public override {
        _revokeAttribute(identity, msg.sender, name, value);
    }

    /**
     * @inheritdoc IDIDRegistry
     */
    function revokeAttributeSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 name,
        bytes calldata value
    ) public override {
        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0x19),
                bytes1(0x00),
                address(this),
                nonce[identityOwner(identity)],
                identity,
                "revokeAttribute",
                name,
                value
            )
        );
        _revokeAttribute(identity, _checkSignature(identity, sigV, sigR, sigS, hash), name, value);
    }

    function _revokeAttribute(
        address identity,
        address actor,
        bytes32 name,
        bytes calldata value
    ) internal onlyOwner(identity, actor) {
        emit DIDAttributeChanged(identity, name, value, 0, changed[identity]);
        changed[identity] = block.number;
    }

    // ============ Signature Verification ============

    /**
     * @dev Verifies a signature and returns the signer address
     * @param identity The identity address
     * @param sigV V component of signature
     * @param sigR R component of signature
     * @param sigS S component of signature
     * @param hash The message hash
     * @return The signer address
     */
    function _checkSignature(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 hash
    ) internal returns (address) {
        address signer = ecrecover(hash, sigV, sigR, sigS);
        require(signer == identityOwner(identity), "DIDRegistry: invalid signature");
        nonce[signer]++;
        return signer;
    }
}
