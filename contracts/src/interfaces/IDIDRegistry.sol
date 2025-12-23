// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IDIDRegistry
 * @notice Interface for ERC-1056 based Decentralized Identity Registry
 * @dev Manages DIDs (Decentralized Identifiers), delegates, and attributes
 */
interface IDIDRegistry {
    // Events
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

    /**
     * @notice Returns the current owner of an identity
     * @param identity The address of the identity
     * @return The owner address (defaults to identity itself if not changed)
     */
    function identityOwner(address identity) external view returns (address);

    /**
     * @notice Changes the owner of an identity
     * @param identity The address of the identity
     * @param newOwner The new owner address
     */
    function changeOwner(address identity, address newOwner) external;

    /**
     * @notice Changes the owner using a signed message (meta-transaction)
     * @param identity The address of the identity
     * @param sigV V component of signature
     * @param sigR R component of signature
     * @param sigS S component of signature
     * @param newOwner The new owner address
     */
    function changeOwnerSigned(address identity, uint8 sigV, bytes32 sigR, bytes32 sigS, address newOwner) external;

    /**
     * @notice Adds a delegate for a specific purpose
     * @param identity The address of the identity
     * @param delegateType The type of delegation (e.g., "sigAuth", "veriKey")
     * @param delegate The delegate address
     * @param validity Duration in seconds for which the delegation is valid
     */
    function addDelegate(address identity, bytes32 delegateType, address delegate, uint256 validity) external;

    /**
     * @notice Adds a delegate using a signed message
     * @param identity The address of the identity
     * @param sigV V component of signature
     * @param sigR R component of signature
     * @param sigS S component of signature
     * @param delegateType The type of delegation
     * @param delegate The delegate address
     * @param validity Duration in seconds
     */
    function addDelegateSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 delegateType,
        address delegate,
        uint256 validity
    ) external;

    /**
     * @notice Revokes a delegate
     * @param identity The address of the identity
     * @param delegateType The type of delegation
     * @param delegate The delegate address to revoke
     */
    function revokeDelegate(address identity, bytes32 delegateType, address delegate) external;

    /**
     * @notice Revokes a delegate using a signed message
     * @param identity The address of the identity
     * @param sigV V component of signature
     * @param sigR R component of signature
     * @param sigS S component of signature
     * @param delegateType The type of delegation
     * @param delegate The delegate address to revoke
     */
    function revokeDelegateSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 delegateType,
        address delegate
    ) external;

    /**
     * @notice Checks if a delegate is valid
     * @param identity The address of the identity
     * @param delegateType The type of delegation
     * @param delegate The delegate address to check
     * @return True if the delegate is valid
     */
    function validDelegate(address identity, bytes32 delegateType, address delegate) external view returns (bool);

    /**
     * @notice Sets an attribute for an identity
     * @param identity The address of the identity
     * @param name The attribute name
     * @param value The attribute value
     * @param validity Duration in seconds for which the attribute is valid
     */
    function setAttribute(address identity, bytes32 name, bytes calldata value, uint256 validity) external;

    /**
     * @notice Sets an attribute using a signed message
     * @param identity The address of the identity
     * @param sigV V component of signature
     * @param sigR R component of signature
     * @param sigS S component of signature
     * @param name The attribute name
     * @param value The attribute value
     * @param validity Duration in seconds
     */
    function setAttributeSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 name,
        bytes calldata value,
        uint256 validity
    ) external;

    /**
     * @notice Revokes an attribute
     * @param identity The address of the identity
     * @param name The attribute name
     * @param value The attribute value to revoke
     */
    function revokeAttribute(address identity, bytes32 name, bytes calldata value) external;

    /**
     * @notice Revokes an attribute using a signed message
     * @param identity The address of the identity
     * @param sigV V component of signature
     * @param sigR R component of signature
     * @param sigS S component of signature
     * @param name The attribute name
     * @param value The attribute value to revoke
     */
    function revokeAttributeSigned(
        address identity,
        uint8 sigV,
        bytes32 sigR,
        bytes32 sigS,
        bytes32 name,
        bytes calldata value
    ) external;

    /**
     * @notice Returns the block number of the last change for an identity
     * @param identity The address of the identity
     * @return The block number of the last change
     */
    function changed(address identity) external view returns (uint256);

    /**
     * @notice Returns the nonce for an identity (used for meta-transactions)
     * @param identity The address of the identity
     * @return The current nonce
     */
    function nonce(address identity) external view returns (uint256);
}
