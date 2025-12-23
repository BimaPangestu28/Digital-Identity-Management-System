// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ICredentialRegistry} from "./interfaces/ICredentialRegistry.sol";
import {IIssuerRegistry} from "./interfaces/IIssuerRegistry.sol";

/**
 * @title CredentialRegistry
 * @notice Registry for anchoring and managing Verifiable Credentials on-chain
 * @dev Stores credential hashes (not full credentials) for verification and revocation
 *
 * This contract works with BBS+ signatures where:
 * - Full credentials are stored off-chain (user wallet or IPFS)
 * - Only credential hashes are stored on-chain for anchoring
 * - Issuers can revoke credentials they issued
 * - Verifiers can check credential status on-chain
 */
contract CredentialRegistry is ICredentialRegistry {
    // Reference to the IssuerRegistry for access control
    // solhint-disable-next-line var-name-mixedcase
    IIssuerRegistry public immutable ISSUER_REGISTRY;

    // Mapping from credential hash to credential record
    mapping(bytes32 => CredentialRecord) private _credentials;

    // Mapping from issuer to their credential hashes
    mapping(address => bytes32[]) private _issuerCredentials;

    // Mapping from holder to their credential hashes
    mapping(address => bytes32[]) private _holderCredentials;

    // Total number of credentials registered
    uint256 public totalCredentials;

    // ============ Errors ============

    error NotAuthorizedIssuer();
    error CredentialAlreadyExists();
    error CredentialNotFound();
    error NotCredentialIssuer();
    error CredentialAlreadyRevoked();
    error InvalidExpirationTime();
    error ArrayLengthMismatch();

    // ============ Constructor ============

    /**
     * @param _issuerRegistry Address of the IssuerRegistry contract
     */
    constructor(address _issuerRegistry) {
        ISSUER_REGISTRY = IIssuerRegistry(_issuerRegistry);
    }

    // ============ Modifiers ============

    /**
     * @dev Ensures the caller is a registered issuer
     */
    modifier onlyIssuer() {
        _checkIssuer();
        _;
    }

    function _checkIssuer() internal view {
        if (!ISSUER_REGISTRY.isIssuer(msg.sender)) {
            revert NotAuthorizedIssuer();
        }
    }

    // ============ Registration Functions ============

    /**
     * @inheritdoc ICredentialRegistry
     */
    function registerCredential(
        bytes32 credentialHash,
        address holder,
        uint256 expiresAt
    ) external override onlyIssuer {
        _registerCredential(credentialHash, holder, expiresAt);
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function registerCredentialBatch(
        bytes32[] calldata credentialHashes,
        address[] calldata holders,
        uint256[] calldata expiresAts
    ) external override onlyIssuer {
        if (
            credentialHashes.length != holders.length ||
            credentialHashes.length != expiresAts.length
        ) {
            revert ArrayLengthMismatch();
        }

        for (uint256 i = 0; i < credentialHashes.length; i++) {
            _registerCredential(credentialHashes[i], holders[i], expiresAts[i]);
        }
    }

    function _registerCredential(
        bytes32 credentialHash,
        address holder,
        uint256 expiresAt
    ) internal {
        if (_credentials[credentialHash].issuer != address(0)) {
            revert CredentialAlreadyExists();
        }

        if (expiresAt != 0 && expiresAt <= block.timestamp) {
            revert InvalidExpirationTime();
        }

        CredentialRecord storage record = _credentials[credentialHash];
        record.issuer = msg.sender;
        record.holder = holder;
        record.issuedAt = block.timestamp;
        record.expiresAt = expiresAt;
        record.revoked = false;
        record.revokedAt = 0;

        _issuerCredentials[msg.sender].push(credentialHash);
        _holderCredentials[holder].push(credentialHash);
        totalCredentials++;

        emit CredentialRegistered(
            credentialHash,
            msg.sender,
            holder,
            block.timestamp,
            expiresAt
        );
    }

    // ============ Revocation Functions ============

    /**
     * @inheritdoc ICredentialRegistry
     */
    function revokeCredential(bytes32 credentialHash) external override {
        _revokeCredential(credentialHash);
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function revokeCredentialBatch(bytes32[] calldata credentialHashes) external override {
        for (uint256 i = 0; i < credentialHashes.length; i++) {
            _revokeCredential(credentialHashes[i]);
        }
    }

    function _revokeCredential(bytes32 credentialHash) internal {
        CredentialRecord storage record = _credentials[credentialHash];

        if (record.issuer == address(0)) {
            revert CredentialNotFound();
        }

        if (record.issuer != msg.sender) {
            revert NotCredentialIssuer();
        }

        if (record.revoked) {
            revert CredentialAlreadyRevoked();
        }

        record.revoked = true;
        record.revokedAt = block.timestamp;

        emit CredentialRevoked(credentialHash, msg.sender, block.timestamp);
    }

    // ============ View Functions ============

    /**
     * @inheritdoc ICredentialRegistry
     */
    function isCredentialValid(bytes32 credentialHash) external view override returns (bool) {
        return getCredentialStatus(credentialHash) == CredentialStatus.Active;
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function getCredentialStatus(bytes32 credentialHash) public view override returns (CredentialStatus) {
        CredentialRecord storage record = _credentials[credentialHash];

        if (record.issuer == address(0)) {
            return CredentialStatus.NotFound;
        }

        if (record.revoked) {
            return CredentialStatus.Revoked;
        }

        if (record.expiresAt != 0 && record.expiresAt <= block.timestamp) {
            return CredentialStatus.Expired;
        }

        return CredentialStatus.Active;
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function getCredentialRecord(bytes32 credentialHash) external view override returns (CredentialRecord memory) {
        return _credentials[credentialHash];
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function getIssuer(bytes32 credentialHash) external view override returns (address) {
        return _credentials[credentialHash].issuer;
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function getHolder(bytes32 credentialHash) external view override returns (address) {
        return _credentials[credentialHash].holder;
    }

    /**
     * @inheritdoc ICredentialRegistry
     */
    function verifyCredential(
        bytes32 credentialHash,
        address expectedIssuer,
        address expectedHolder
    ) external view override returns (bool) {
        CredentialRecord storage record = _credentials[credentialHash];

        if (getCredentialStatus(credentialHash) != CredentialStatus.Active) {
            return false;
        }

        if (record.issuer != expectedIssuer) {
            return false;
        }

        if (record.holder != expectedHolder) {
            return false;
        }

        return true;
    }

    // ============ Additional View Functions ============

    /**
     * @notice Gets all credentials issued by an issuer
     * @param issuer The issuer address
     * @return Array of credential hashes
     */
    function getIssuerCredentials(address issuer) external view returns (bytes32[] memory) {
        return _issuerCredentials[issuer];
    }

    /**
     * @notice Gets all credentials held by a holder
     * @param holder The holder address
     * @return Array of credential hashes
     */
    function getHolderCredentials(address holder) external view returns (bytes32[] memory) {
        return _holderCredentials[holder];
    }

    /**
     * @notice Gets the count of credentials for an issuer
     * @param issuer The issuer address
     * @return The count
     */
    function getIssuerCredentialCount(address issuer) external view returns (uint256) {
        return _issuerCredentials[issuer].length;
    }

    /**
     * @notice Gets the count of credentials for a holder
     * @param holder The holder address
     * @return The count
     */
    function getHolderCredentialCount(address holder) external view returns (uint256) {
        return _holderCredentials[holder].length;
    }
}
