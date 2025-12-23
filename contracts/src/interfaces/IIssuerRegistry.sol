// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IIssuerRegistry
 * @notice Interface for Trusted Issuer Registry
 * @dev Manages trusted credential issuers and their permissions
 */
interface IIssuerRegistry {
    // Issuer status enum
    enum IssuerStatus {
        NotRegistered,
        Active,
        Suspended,
        Revoked
    }

    // Issuer record structure
    struct IssuerRecord {
        IssuerStatus status;
        string name;
        string did;
        uint256 registeredAt;
        uint256 updatedAt;
    }

    // Events
    event IssuerAdded(address indexed issuer, string name, string did, string[] credentialTypes);

    event IssuerRemoved(address indexed issuer);

    event IssuerSuspended(address indexed issuer);

    event IssuerReactivated(address indexed issuer);

    event IssuerUpdated(address indexed issuer, string name, string did);

    event CredentialTypeAdded(address indexed issuer, string credentialType);

    event CredentialTypeRemoved(address indexed issuer, string credentialType);

    /**
     * @notice Adds a new trusted issuer
     * @param issuer The address of the issuer
     * @param name Human-readable name of the issuer
     * @param did DID string of the issuer
     * @param credentialTypes Array of credential types the issuer can issue
     */
    function addIssuer(
        address issuer,
        string calldata name,
        string calldata did,
        string[] calldata credentialTypes
    ) external;

    /**
     * @notice Removes an issuer (revokes permanently)
     * @param issuer The address of the issuer to remove
     */
    function removeIssuer(address issuer) external;

    /**
     * @notice Suspends an issuer temporarily
     * @param issuer The address of the issuer to suspend
     */
    function suspendIssuer(address issuer) external;

    /**
     * @notice Reactivates a suspended issuer
     * @param issuer The address of the issuer to reactivate
     */
    function reactivateIssuer(address issuer) external;

    /**
     * @notice Updates issuer metadata
     * @param issuer The address of the issuer
     * @param name New name for the issuer
     * @param did New DID for the issuer
     */
    function updateIssuer(address issuer, string calldata name, string calldata did) external;

    /**
     * @notice Adds a credential type to an issuer's permissions
     * @param issuer The address of the issuer
     * @param credentialType The credential type to add
     */
    function addCredentialType(address issuer, string calldata credentialType) external;

    /**
     * @notice Removes a credential type from an issuer's permissions
     * @param issuer The address of the issuer
     * @param credentialType The credential type to remove
     */
    function removeCredentialType(address issuer, string calldata credentialType) external;

    /**
     * @notice Checks if an address is a registered issuer
     * @param issuer The address to check
     * @return True if the address is a registered active issuer
     */
    function isIssuer(address issuer) external view returns (bool);

    /**
     * @notice Checks if an issuer can issue a specific credential type
     * @param issuer The address of the issuer
     * @param credentialType The credential type to check
     * @return True if the issuer can issue the credential type
     */
    function canIssue(address issuer, string calldata credentialType) external view returns (bool);

    /**
     * @notice Gets the status of an issuer
     * @param issuer The address of the issuer
     * @return The issuer status
     */
    function getIssuerStatus(address issuer) external view returns (IssuerStatus);

    /**
     * @notice Gets the full record of an issuer
     * @param issuer The address of the issuer
     * @return The issuer record
     */
    function getIssuerRecord(address issuer) external view returns (IssuerRecord memory);

    /**
     * @notice Gets all credential types an issuer can issue
     * @param issuer The address of the issuer
     * @return Array of credential types
     */
    function getCredentialTypes(address issuer) external view returns (string[] memory);

    /**
     * @notice Gets the total number of registered issuers
     * @return The count of registered issuers
     */
    function getIssuerCount() external view returns (uint256);
}
