// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {IIssuerRegistry} from "./interfaces/IIssuerRegistry.sol";

/**
 * @title IssuerRegistry
 * @notice Registry for managing trusted credential issuers
 * @dev Uses OpenZeppelin AccessControl for role-based permissions
 *
 * Roles:
 * - DEFAULT_ADMIN_ROLE: Can add/remove admins and managers
 * - ISSUER_MANAGER_ROLE: Can add/remove/suspend issuers
 */
contract IssuerRegistry is IIssuerRegistry, AccessControl {
    // Role for managing issuers
    bytes32 public constant ISSUER_MANAGER_ROLE = keccak256("ISSUER_MANAGER_ROLE");

    // Mapping from issuer address to their record
    mapping(address => IssuerRecord) private _issuers;

    // Mapping from issuer address to their credential types
    mapping(address => mapping(string => bool)) private _credentialTypes;

    // Mapping from issuer address to array of credential type strings
    mapping(address => string[]) private _credentialTypeList;

    // Array of all registered issuer addresses
    address[] private _issuerList;

    // Mapping to track if an address is in the issuer list
    mapping(address => bool) private _inIssuerList;

    // ============ Errors ============

    error IssuerAlreadyExists();
    error IssuerNotFound();
    error IssuerNotActive();
    error IssuerNotSuspended();
    error IssuerRevoked();
    error CredentialTypeAlreadyExists();
    error CredentialTypeNotFound();
    error InvalidAddress();
    error EmptyCredentialTypes();

    // ============ Constructor ============

    /**
     * @param admin Address of the initial admin
     */
    constructor(address admin) {
        if (admin == address(0)) {
            revert InvalidAddress();
        }
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ISSUER_MANAGER_ROLE, admin);
    }

    // ============ Issuer Management ============

    /**
     * @inheritdoc IIssuerRegistry
     */
    function addIssuer(
        address issuer,
        string calldata name,
        string calldata did,
        string[] calldata credentialTypes
    ) external override onlyRole(ISSUER_MANAGER_ROLE) {
        if (issuer == address(0)) {
            revert InvalidAddress();
        }

        if (_issuers[issuer].status != IssuerStatus.NotRegistered) {
            revert IssuerAlreadyExists();
        }

        if (credentialTypes.length == 0) {
            revert EmptyCredentialTypes();
        }

        _issuers[issuer] = IssuerRecord({
            status: IssuerStatus.Active,
            name: name,
            did: did,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });

        for (uint256 i = 0; i < credentialTypes.length; i++) {
            _credentialTypes[issuer][credentialTypes[i]] = true;
            _credentialTypeList[issuer].push(credentialTypes[i]);
        }

        if (!_inIssuerList[issuer]) {
            _issuerList.push(issuer);
            _inIssuerList[issuer] = true;
        }

        emit IssuerAdded(issuer, name, did, credentialTypes);
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function removeIssuer(address issuer) external override onlyRole(ISSUER_MANAGER_ROLE) {
        _checkIssuerExists(issuer);

        _issuers[issuer].status = IssuerStatus.Revoked;
        _issuers[issuer].updatedAt = block.timestamp;

        emit IssuerRemoved(issuer);
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function suspendIssuer(address issuer) external override onlyRole(ISSUER_MANAGER_ROLE) {
        _checkIssuerExists(issuer);

        if (_issuers[issuer].status == IssuerStatus.Revoked) {
            revert IssuerRevoked();
        }

        if (_issuers[issuer].status != IssuerStatus.Active) {
            revert IssuerNotActive();
        }

        _issuers[issuer].status = IssuerStatus.Suspended;
        _issuers[issuer].updatedAt = block.timestamp;

        emit IssuerSuspended(issuer);
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function reactivateIssuer(address issuer) external override onlyRole(ISSUER_MANAGER_ROLE) {
        _checkIssuerExists(issuer);

        if (_issuers[issuer].status == IssuerStatus.Revoked) {
            revert IssuerRevoked();
        }

        if (_issuers[issuer].status != IssuerStatus.Suspended) {
            revert IssuerNotSuspended();
        }

        _issuers[issuer].status = IssuerStatus.Active;
        _issuers[issuer].updatedAt = block.timestamp;

        emit IssuerReactivated(issuer);
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function updateIssuer(
        address issuer,
        string calldata name,
        string calldata did
    ) external override onlyRole(ISSUER_MANAGER_ROLE) {
        _checkIssuerExists(issuer);

        _issuers[issuer].name = name;
        _issuers[issuer].did = did;
        _issuers[issuer].updatedAt = block.timestamp;

        emit IssuerUpdated(issuer, name, did);
    }

    // ============ Credential Type Management ============

    /**
     * @inheritdoc IIssuerRegistry
     */
    function addCredentialType(
        address issuer,
        string calldata credentialType
    ) external override onlyRole(ISSUER_MANAGER_ROLE) {
        _checkIssuerExists(issuer);

        if (_credentialTypes[issuer][credentialType]) {
            revert CredentialTypeAlreadyExists();
        }

        _credentialTypes[issuer][credentialType] = true;
        _credentialTypeList[issuer].push(credentialType);

        emit CredentialTypeAdded(issuer, credentialType);
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function removeCredentialType(
        address issuer,
        string calldata credentialType
    ) external override onlyRole(ISSUER_MANAGER_ROLE) {
        _checkIssuerExists(issuer);

        if (!_credentialTypes[issuer][credentialType]) {
            revert CredentialTypeNotFound();
        }

        _credentialTypes[issuer][credentialType] = false;

        // Remove from the list (swap and pop)
        string[] storage typeList = _credentialTypeList[issuer];
        for (uint256 i = 0; i < typeList.length; i++) {
            if (keccak256(bytes(typeList[i])) == keccak256(bytes(credentialType))) {
                typeList[i] = typeList[typeList.length - 1];
                typeList.pop();
                break;
            }
        }

        emit CredentialTypeRemoved(issuer, credentialType);
    }

    // ============ View Functions ============

    /**
     * @inheritdoc IIssuerRegistry
     */
    function isIssuer(address issuer) external view override returns (bool) {
        return _issuers[issuer].status == IssuerStatus.Active;
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function canIssue(
        address issuer,
        string calldata credentialType
    ) external view override returns (bool) {
        if (_issuers[issuer].status != IssuerStatus.Active) {
            return false;
        }
        return _credentialTypes[issuer][credentialType];
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function getIssuerStatus(address issuer) external view override returns (IssuerStatus) {
        return _issuers[issuer].status;
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function getIssuerRecord(address issuer) external view override returns (IssuerRecord memory) {
        return _issuers[issuer];
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function getCredentialTypes(address issuer) external view override returns (string[] memory) {
        return _credentialTypeList[issuer];
    }

    /**
     * @inheritdoc IIssuerRegistry
     */
    function getIssuerCount() external view override returns (uint256) {
        return _issuerList.length;
    }

    /**
     * @notice Gets all registered issuer addresses
     * @return Array of issuer addresses
     */
    function getAllIssuers() external view returns (address[] memory) {
        return _issuerList;
    }

    /**
     * @notice Gets active issuers only
     * @return Array of active issuer addresses
     */
    function getActiveIssuers() external view returns (address[] memory) {
        uint256 activeCount = 0;
        for (uint256 i = 0; i < _issuerList.length; i++) {
            if (_issuers[_issuerList[i]].status == IssuerStatus.Active) {
                activeCount++;
            }
        }

        address[] memory activeIssuers = new address[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < _issuerList.length; i++) {
            if (_issuers[_issuerList[i]].status == IssuerStatus.Active) {
                activeIssuers[index] = _issuerList[i];
                index++;
            }
        }

        return activeIssuers;
    }

    // ============ Internal Functions ============

    function _checkIssuerExists(address issuer) internal view {
        if (_issuers[issuer].status == IssuerStatus.NotRegistered) {
            revert IssuerNotFound();
        }
    }
}
