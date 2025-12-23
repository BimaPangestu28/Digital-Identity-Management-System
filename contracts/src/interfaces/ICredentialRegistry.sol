// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ICredentialRegistry
 * @notice Interface for Verifiable Credential Registry
 * @dev Manages credential anchoring, status, and revocation
 */
interface ICredentialRegistry {
    // Credential status enum
    enum CredentialStatus {
        NotFound,
        Active,
        Revoked,
        Expired
    }

    // Credential metadata structure
    struct CredentialRecord {
        address issuer;
        address holder;
        uint256 issuedAt;
        uint256 expiresAt;
        bool revoked;
        uint256 revokedAt;
    }

    // Events
    event CredentialRegistered(
        bytes32 indexed credentialHash,
        address indexed issuer,
        address indexed holder,
        uint256 issuedAt,
        uint256 expiresAt
    );

    event CredentialRevoked(bytes32 indexed credentialHash, address indexed issuer, uint256 revokedAt);

    event CredentialStatusChecked(bytes32 indexed credentialHash, CredentialStatus status);

    /**
     * @notice Registers a new credential hash on-chain
     * @param credentialHash Keccak256 hash of the full credential
     * @param holder The DID/address of the credential holder
     * @param expiresAt Timestamp when the credential expires (0 for no expiry)
     */
    function registerCredential(bytes32 credentialHash, address holder, uint256 expiresAt) external;

    /**
     * @notice Registers multiple credentials in a batch
     * @param credentialHashes Array of credential hashes
     * @param holders Array of holder addresses
     * @param expiresAts Array of expiration timestamps
     */
    function registerCredentialBatch(
        bytes32[] calldata credentialHashes,
        address[] calldata holders,
        uint256[] calldata expiresAts
    ) external;

    /**
     * @notice Revokes a credential
     * @param credentialHash The hash of the credential to revoke
     */
    function revokeCredential(bytes32 credentialHash) external;

    /**
     * @notice Revokes multiple credentials in a batch
     * @param credentialHashes Array of credential hashes to revoke
     */
    function revokeCredentialBatch(bytes32[] calldata credentialHashes) external;

    /**
     * @notice Checks if a credential is valid (active and not expired/revoked)
     * @param credentialHash The hash of the credential
     * @return True if the credential is valid
     */
    function isCredentialValid(bytes32 credentialHash) external view returns (bool);

    /**
     * @notice Gets the current status of a credential
     * @param credentialHash The hash of the credential
     * @return The credential status
     */
    function getCredentialStatus(bytes32 credentialHash) external view returns (CredentialStatus);

    /**
     * @notice Gets the full record of a credential
     * @param credentialHash The hash of the credential
     * @return The credential record
     */
    function getCredentialRecord(bytes32 credentialHash) external view returns (CredentialRecord memory);

    /**
     * @notice Gets the issuer of a credential
     * @param credentialHash The hash of the credential
     * @return The issuer address
     */
    function getIssuer(bytes32 credentialHash) external view returns (address);

    /**
     * @notice Gets the holder of a credential
     * @param credentialHash The hash of the credential
     * @return The holder address
     */
    function getHolder(bytes32 credentialHash) external view returns (address);

    /**
     * @notice Verifies a credential hash matches expected parameters
     * @param credentialHash The hash of the credential
     * @param expectedIssuer The expected issuer address
     * @param expectedHolder The expected holder address
     * @return True if all parameters match and credential is valid
     */
    function verifyCredential(
        bytes32 credentialHash,
        address expectedIssuer,
        address expectedHolder
    ) external view returns (bool);
}
