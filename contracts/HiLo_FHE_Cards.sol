pragma solidity ^0.8.24;
import { FHE, euint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract HiLoFHECardGame is SepoliaConfig {
    using FHE for euint32;
    using FHE for ebool;

    address public owner;
    mapping(address => bool) public isProvider;
    mapping(address => uint256) public lastSubmissionTime;
    mapping(address => uint256) public lastDecryptionRequestTime;
    uint256 public cooldownSeconds = 30;
    bool public paused;
    uint256 public currentBatchId = 1;
    bool public batchOpen = false;

    struct DecryptionContext {
        uint256 batchId;
        bytes32 stateHash;
        bool processed;
    }
    mapping(uint256 => DecryptionContext) public decryptionContexts;

    euint32 public encryptedCurrentCard;
    euint32 public encryptedNextCard;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event ProviderAdded(address indexed provider);
    event ProviderRemoved(address indexed provider);
    event CooldownSet(uint256 oldCooldown, uint256 newCooldown);
    event ContractPaused();
    event ContractUnpaused();
    event BatchOpened(uint256 batchId);
    event BatchClosed(uint256 batchId);
    event CardsSubmitted(uint256 batchId, address indexed provider);
    event GuessSubmitted(uint256 batchId, address indexed player, bool guessIsHigher);
    event DecryptionRequested(uint256 indexed requestId, uint256 batchId);
    event DecryptionCompleted(uint256 indexed requestId, uint256 batchId, bool result);

    error NotOwner();
    error NotProvider();
    error Paused();
    error CooldownActive();
    error InvalidBatchState();
    error ReplayDetected();
    error StateMismatch();
    error InvalidProof();
    error NotInitialized();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyProvider() {
        if (!isProvider[msg.sender]) revert NotProvider();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert Paused();
        _;
    }

    modifier checkCooldown(address _address, uint256 _lastTime, uint256 _cooldown) {
        if (block.timestamp < _lastTime + _cooldown) revert CooldownActive();
        _;
    }

    constructor() {
        owner = msg.sender;
        isProvider[owner] = true;
        emit ProviderAdded(owner);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function addProvider(address provider) external onlyOwner {
        if (!isProvider[provider]) {
            isProvider[provider] = true;
            emit ProviderAdded(provider);
        }
    }

    function removeProvider(address provider) external onlyOwner {
        if (isProvider[provider]) {
            isProvider[provider] = false;
            emit ProviderRemoved(provider);
        }
    }

    function setCooldownSeconds(uint256 newCooldown) external onlyOwner {
        emit CooldownSet(cooldownSeconds, newCooldown);
        cooldownSeconds = newCooldown;
    }

    function pause() external onlyOwner whenNotPaused {
        paused = true;
        emit ContractPaused();
    }

    function unpause() external onlyOwner {
        paused = false;
        emit ContractUnpaused();
    }

    function openBatch() external onlyOwner whenNotPaused {
        if (batchOpen) revert InvalidBatchState();
        batchOpen = true;
        emit BatchOpened(currentBatchId);
    }

    function closeBatch() external onlyOwner whenNotPaused {
        if (!batchOpen) revert InvalidBatchState();
        batchOpen = false;
        emit BatchClosed(currentBatchId);
        currentBatchId++;
    }

    function _initIfNeeded(euint32 cipher) internal {
        if (!FHE.isInitialized(cipher)) revert NotInitialized();
    }

    function _hashCiphertexts(bytes32[] memory cts) internal pure returns (bytes32) {
        return keccak256(abi.encode(cts, address(this)));
    }

    function submitEncryptedCards(euint32 _currentCard, euint32 _nextCard)
        external
        onlyProvider
        whenNotPaused
        checkCooldown(msg.sender, lastSubmissionTime[msg.sender], cooldownSeconds)
    {
        if (!batchOpen) revert InvalidBatchState();
        encryptedCurrentCard = _currentCard;
        encryptedNextCard = _nextCard;
        lastSubmissionTime[msg.sender] = block.timestamp;
        emit CardsSubmitted(currentBatchId, msg.sender);
    }

    function submitGuess(bool guessIsHigher)
        external
        whenNotPaused
        checkCooldown(msg.sender, lastDecryptionRequestTime[msg.sender], cooldownSeconds)
    {
        if (!batchOpen) revert InvalidBatchState();
        _initIfNeeded(encryptedCurrentCard);
        _initIfNeeded(encryptedNextCard);

        ebool result;
        if (guessIsHigher) {
            result = encryptedNextCard.ge(encryptedCurrentCard);
        } else {
            result = encryptedNextCard.le(encryptedCurrentCard);
        }

        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(result);

        bytes32 stateHash = _hashCiphertexts(cts);
        uint256 requestId = FHE.requestDecryption(cts, this.myCallback.selector);

        decryptionContexts[requestId] = DecryptionContext({
            batchId: currentBatchId,
            stateHash: stateHash,
            processed: false
        });

        lastDecryptionRequestTime[msg.sender] = block.timestamp;
        emit GuessSubmitted(currentBatchId, msg.sender, guessIsHigher);
        emit DecryptionRequested(requestId, currentBatchId);
    }

    function myCallback(
        uint256 requestId,
        bytes memory cleartexts,
        bytes memory proof
    ) public {
        if (decryptionContexts[requestId].processed) revert ReplayDetected();

        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(ebool.wrap(abi.decode(cleartexts, (bool)))); // Rebuild cts from current storage state
        bytes32 currentHash = _hashCiphertexts(cts); // Recalculate hash

        if (currentHash != decryptionContexts[requestId].stateHash) revert StateMismatch();
        if (!FHE.checkSignatures(requestId, cleartexts, proof)) revert InvalidProof();

        bool result = abi.decode(cleartexts, (bool));
        decryptionContexts[requestId].processed = true;
        emit DecryptionCompleted(requestId, decryptionContexts[requestId].batchId, result);
    }
}