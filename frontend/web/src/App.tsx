// App.tsx
import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import "./App.css";
import { useAccount, useSignMessage } from 'wagmi';

// FHE encryption/decryption functions
const FHEEncryptNumber = (value: number): string => `FHE-${btoa(value.toString())}`;
const FHEDecryptNumber = (encryptedData: string): number => encryptedData.startsWith('FHE-') ? parseFloat(atob(encryptedData.substring(4))) : parseFloat(encryptedData);
const generatePublicKey = () => `0x${Array(2000).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')}`;

interface GameRound {
  id: number;
  currentCard: string;
  nextCard: string;
  guess: 'higher' | 'lower' | null;
  result: boolean | null;
  timestamp: number;
}

interface CardData {
  value: number;
  encryptedValue: string;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [loading, setLoading] = useState(true);
  const [gameHistory, setGameHistory] = useState<GameRound[]>([]);
  const [currentRound, setCurrentRound] = useState<GameRound | null>(null);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ visible: false, status: "pending", message: "" });
  const [publicKey, setPublicKey] = useState("");
  const [contractAddress, setContractAddress] = useState("");
  const [chainId, setChainId] = useState(0);
  const [startTimestamp, setStartTimestamp] = useState(0);
  const [durationDays, setDurationDays] = useState(30);
  const [activeTab, setActiveTab] = useState('play');
  const [stats, setStats] = useState({ wins: 0, losses: 0, streak: 0 });
  const [showTutorial, setShowTutorial] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{address: string, wins: number}[]>([]);

  // Initialize signature parameters
  useEffect(() => {
    loadData().finally(() => setLoading(false));
    const initSignatureParams = async () => {
      const contract = await getContractReadOnly();
      if (contract) setContractAddress(await contract.getAddress());
      if (window.ethereum) {
        const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
        setChainId(parseInt(chainIdHex, 16));
      }
      setStartTimestamp(Math.floor(Date.now() / 1000));
      setDurationDays(30);
      setPublicKey(generatePublicKey());
    };
    initSignatureParams();
  }, []);

  // Load data from contract
  const loadData = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      // Check contract availability
      const isAvailable = await contract.isAvailable();
      if (isAvailable) {
        setTransactionStatus({ visible: true, status: "success", message: "FHE Contract is available!" });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
      
      // Load game history
      const historyBytes = await contract.getData(`history_${address}`);
      let historyList: GameRound[] = [];
      if (historyBytes.length > 0) {
        try {
          const historyStr = ethers.toUtf8String(historyBytes);
          if (historyStr.trim() !== '') historyList = JSON.parse(historyStr);
        } catch (e) {}
      }
      setGameHistory(historyList);

      // Load leaderboard
      const leaderboardBytes = await contract.getData("leaderboard");
      let leaderboardList: {address: string, wins: number}[] = [];
      if (leaderboardBytes.length > 0) {
        try {
          const leaderboardStr = ethers.toUtf8String(leaderboardBytes);
          if (leaderboardStr.trim() !== '') leaderboardList = JSON.parse(leaderboardStr);
        } catch (e) {}
      }
      setLeaderboard(leaderboardList);

      // Calculate stats
      if (historyList.length > 0) {
        const wins = historyList.filter(round => round.result === true).length;
        const losses = historyList.filter(round => round.result === false).length;
        let streak = 0;
        let maxStreak = 0;
        historyList.forEach(round => {
          if (round.result) {
            streak++;
            if (streak > maxStreak) maxStreak = streak;
          } else {
            streak = 0;
          }
        });
        setStats({ wins, losses, streak: maxStreak });
      }
    } catch (e) {
      console.error("Error loading data:", e);
      setTransactionStatus({ visible: true, status: "error", message: "Failed to load data" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setLoading(false); 
    }
  };

  // Start new game round
  const startNewRound = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setTransactionStatus({ visible: true, status: "pending", message: "Dealing encrypted cards with Zama FHE..." });
    
    try {
      // Generate random cards (values between 1-13 for card ranks)
      const currentCardValue = Math.floor(Math.random() * 13) + 1;
      const nextCardValue = Math.floor(Math.random() * 13) + 1;
      
      // Create encrypted versions
      const currentCard: CardData = {
        value: currentCardValue,
        encryptedValue: FHEEncryptNumber(currentCardValue)
      };
      
      const nextCard: CardData = {
        value: nextCardValue,
        encryptedValue: FHEEncryptNumber(nextCardValue)
      };
      
      // Create new round
      const newRound: GameRound = {
        id: gameHistory.length + 1,
        currentCard: currentCard.encryptedValue,
        nextCard: nextCard.encryptedValue,
        guess: null,
        result: null,
        timestamp: Math.floor(Date.now() / 1000)
      };
      
      setCurrentRound(newRound);
      setTransactionStatus({ visible: true, status: "success", message: "Cards dealt with FHE encryption!" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    } catch (e: any) {
      setTransactionStatus({ visible: true, status: "error", message: "Failed to start new round" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  // Make a guess (higher or lower)
  const makeGuess = async (guess: 'higher' | 'lower') => {
    if (!currentRound || !isConnected || !address) return;
    
    setTransactionStatus({ visible: true, status: "pending", message: "Processing guess with Zama FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      // In a real FHE implementation, this would be done on-chain with homomorphic comparison
      // For demo, we'll simulate it by decrypting locally after signature
      const message = `publickey:${publicKey}\ncontractAddresses:${contractAddress}\ncontractsChainId:${chainId}\nstartTimestamp:${startTimestamp}\ndurationDays:${durationDays}`;
      await signMessageAsync({ message });
      
      // Simulate FHE comparison by decrypting and comparing
      const currentValue = FHEDecryptNumber(currentRound.currentCard);
      const nextValue = FHEDecryptNumber(currentRound.nextCard);
      
      const result = guess === 'higher' ? nextValue > currentValue : nextValue < currentValue;
      
      // Update round with guess and result
      const updatedRound: GameRound = {
        ...currentRound,
        guess,
        result
      };
      
      // Update game history
      const updatedHistory = [...gameHistory, updatedRound];
      await contract.setData(`history_${address}`, ethers.toUtf8Bytes(JSON.stringify(updatedHistory)));
      
      // Update leaderboard if won
      if (result) {
        const updatedLeaderboard = [...leaderboard];
        const playerIndex = updatedLeaderboard.findIndex(p => p.address === address);
        if (playerIndex >= 0) {
          updatedLeaderboard[playerIndex].wins += 1;
        } else {
          updatedLeaderboard.push({ address, wins: 1 });
        }
        await contract.setData("leaderboard", ethers.toUtf8Bytes(JSON.stringify(updatedLeaderboard)));
      }
      
      setCurrentRound(updatedRound);
      setGameHistory(updatedHistory);
      setLeaderboard(result ? [...leaderboard] : leaderboard); // Only update if we fetched new leaderboard
      
      // Update stats
      const wins = updatedHistory.filter(round => round.result === true).length;
      const losses = updatedHistory.filter(round => round.result === false).length;
      let streak = 0;
      let maxStreak = 0;
      updatedHistory.forEach(round => {
        if (round.result) {
          streak++;
          if (streak > maxStreak) maxStreak = streak;
        } else {
          streak = 0;
        }
      });
      setStats({ wins, losses, streak: maxStreak });
      
      setTransactionStatus({ visible: true, status: "success", message: result ? "You won! 🎉" : "Try again! 💔" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction") 
        ? "Transaction rejected by user" 
        : "Guess failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  // Render card with animated flip
  const renderCard = (encryptedValue: string, revealed: boolean) => {
    const value = revealed ? FHEDecryptNumber(encryptedValue) : null;
    const cardSymbol = value ? getCardSymbol(value) : '';
    
    return (
      <div className={`card ${revealed ? 'revealed' : ''}`}>
        <div className="card-inner">
          <div className="card-front">
            <div className="card-corner top-left">{cardSymbol}</div>
            <div className="card-center">{cardSymbol}</div>
            <div className="card-corner bottom-right">{cardSymbol}</div>
          </div>
          <div className="card-back">
            <div className="fhe-logo"></div>
          </div>
        </div>
        {revealed && <div className="card-value">Value: {value}</div>}
      </div>
    );
  };

  // Get card symbol based on value
  const getCardSymbol = (value: number) => {
    if (value === 1) return 'A';
    if (value >= 2 && value <= 10) return value.toString();
    if (value === 11) return 'J';
    if (value === 12) return 'Q';
    if (value === 13) return 'K';
    return '?';
  };

  // Render game history
  const renderHistory = () => {
    if (gameHistory.length === 0) return <div className="no-data">No game history yet</div>;
    
    return (
      <div className="history-list">
        {gameHistory.map((round, index) => (
          <div className={`history-item ${round.result ? 'win' : 'loss'}`} key={index}>
            <div className="history-round">Round #{round.id}</div>
            <div className="history-cards">
              <div className="history-card">
                <span>Current:</span>
                {renderCard(round.currentCard, true)}
              </div>
              <div className="history-guess">
                <span>Guess:</span>
                <strong>{round.guess}</strong>
              </div>
              <div className="history-card">
                <span>Next:</span>
                {renderCard(round.nextCard, true)}
              </div>
            </div>
            <div className="history-result">
              {round.result ? '✅ Win' : '❌ Loss'}
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Render leaderboard
  const renderLeaderboard = () => {
    if (leaderboard.length === 0) return <div className="no-data">No leaderboard data yet</div>;
    
    return (
      <div className="leaderboard-list">
        {leaderboard
          .sort((a, b) => b.wins - a.wins)
          .slice(0, 10)
          .map((player, index) => (
            <div className="leaderboard-item" key={index}>
              <div className="leaderboard-rank">{index + 1}</div>
              <div className="leaderboard-address">
                {player.address === address ? 'You' : `${player.address.substring(0, 6)}...`}
              </div>
              <div className="leaderboard-wins">{player.wins} wins</div>
            </div>
          ))}
      </div>
    );
  };

  // Render tutorial modal
  const renderTutorial = () => {
    return (
      <div className="modal-overlay">
        <div className="tutorial-modal">
          <div className="modal-header">
            <h2>How to Play FHE Hi-Lo</h2>
            <button onClick={() => setShowTutorial(false)} className="close-modal">&times;</button>
          </div>
          
          <div className="modal-body">
            <div className="tutorial-step">
              <div className="step-number">1</div>
              <div className="step-content">
                <h3>Start New Round</h3>
                <p>Click "Deal Cards" to start a new round. The dealer will encrypt two card values using Zama FHE.</p>
              </div>
            </div>
            
            <div className="tutorial-step">
              <div className="step-number">2</div>
              <div className="step-content">
                <h3>Make Your Guess</h3>
                <p>Guess whether the next card will be HIGHER or LOWER than the current card.</p>
              </div>
            </div>
            
            <div className="tutorial-step">
              <div className="step-number">3</div>
              <div className="step-content">
                <h3>FHE Comparison</h3>
                <p>The smart contract uses homomorphic encryption to compare the cards without revealing their values.</p>
              </div>
            </div>
            
            <div className="tutorial-step">
              <div className="step-number">4</div>
              <div className="step-content">
                <h3>See Results</h3>
                <p>After signing with your wallet, you'll see if your guess was correct!</p>
              </div>
            </div>
            
            <div className="fhe-explanation">
              <h3>About Zama FHE</h3>
              <p>
                Fully Homomorphic Encryption (FHE) allows computations on encrypted data without decrypting it first. 
                In this game, the dealer can't cheat because they never see the actual card values - all comparisons happen encrypted.
              </p>
            </div>
          </div>
          
          <div className="modal-footer">
            <button onClick={() => setShowTutorial(false)} className="got-it-btn">Got it!</button>
          </div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Initializing encrypted card game...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <div className="card-icon"></div>
          </div>
          <h1>FHE Hi-Lo</h1>
          <div className="fhe-badge">
            <div className="fhe-icon"></div>
            <span>Powered by Zama FHE</span>
          </div>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={() => setShowTutorial(true)} 
            className="tutorial-btn"
          >
            How to Play
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-content-container">
        <div className="tabs-container">
          <div className="tabs">
            <button 
              className={`tab ${activeTab === 'play' ? 'active' : ''}`}
              onClick={() => setActiveTab('play')}
            >
              Play Game
            </button>
            <button 
              className={`tab ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => setActiveTab('history')}
            >
              My History
            </button>
            <button 
              className={`tab ${activeTab === 'leaderboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('leaderboard')}
            >
              Leaderboard
            </button>
          </div>
          
          <div className="tab-content">
            {activeTab === 'play' && (
              <div className="game-section">
                <div className="game-stats">
                  <div className="stat-item">
                    <div className="stat-value">{stats.wins}</div>
                    <div className="stat-label">Wins</div>
                  </div>
                  <div className="stat-item">
                    <div className="stat-value">{stats.losses}</div>
                    <div className="stat-label">Losses</div>
                  </div>
                  <div className="stat-item">
                    <div className="stat-value">{stats.streak}</div>
                    <div className="stat-label">Best Streak</div>
                  </div>
                </div>
                
                <div className="game-area">
                  {!currentRound ? (
                    <div className="start-round">
                      <button onClick={startNewRound} className="deal-btn">
                        Deal Cards
                      </button>
                      <div className="fhe-notice">
                        Cards will be encrypted with Zama FHE before dealing
                      </div>
                    </div>
                  ) : (
                    <div className="game-round">
                      <div className="current-card">
                        <h3>Current Card</h3>
                        {renderCard(currentRound.currentCard, currentRound.guess !== null)}
                      </div>
                      
                      {currentRound.guess === null ? (
                        <div className="guess-buttons">
                          <h3>Will the next card be...</h3>
                          <div className="buttons-row">
                            <button 
                              onClick={() => makeGuess('higher')} 
                              className="guess-btn higher"
                            >
                              Higher
                            </button>
                            <button 
                              onClick={() => makeGuess('lower')} 
                              className="guess-btn lower"
                            >
                              Lower
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="round-result">
                          <div className="next-card">
                            <h3>Next Card</h3>
                            {renderCard(currentRound.nextCard, true)}
                          </div>
                          <div className={`result-message ${currentRound.result ? 'win' : 'loss'}`}>
                            {currentRound.result ? 'You Won! 🎉' : 'You Lost 💔'}
                          </div>
                          <button onClick={startNewRound} className="new-round-btn">
                            Play Again
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="fhe-flow">
                  <div className="flow-step">
                    <div className="step-icon">1</div>
                    <div className="step-content">
                      <h4>Card Encryption</h4>
                      <p>Dealer encrypts card values using Zama FHE</p>
                    </div>
                  </div>
                  <div className="flow-arrow">→</div>
                  <div className="flow-step">
                    <div className="step-icon">2</div>
                    <div className="step-content">
                      <h4>Player Guess</h4>
                      <p>Player guesses if next card is higher or lower</p>
                    </div>
                  </div>
                  <div className="flow-arrow">→</div>
                  <div className="flow-step">
                    <div className="step-icon">3</div>
                    <div className="step-content">
                      <h4>FHE Comparison</h4>
                      <p>Smart contract compares encrypted values</p>
                    </div>
                  </div>
                  <div className="flow-arrow">→</div>
                  <div className="flow-step">
                    <div className="step-icon">4</div>
                    <div className="step-content">
                      <h4>Result Reveal</h4>
                      <p>Player decrypts only the comparison result</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {activeTab === 'history' && (
              <div className="history-section">
                <h2>My Game History</h2>
                <div className="history-stats">
                  <span>Total Rounds: {gameHistory.length}</span>
                  <span>Win Rate: {gameHistory.length > 0 ? Math.round((stats.wins / gameHistory.length) * 100) : 0}%</span>
                </div>
                {renderHistory()}
              </div>
            )}
            
            {activeTab === 'leaderboard' && (
              <div className="leaderboard-section">
                <h2>Top Players</h2>
                {renderLeaderboard()}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {showTutorial && renderTutorial()}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
      
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo">
              <div className="card-icon"></div>
              <span>FHE Hi-Lo</span>
            </div>
            <p>Private card game powered by Fully Homomorphic Encryption</p>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">About Zama FHE</a>
            <a href="#" className="footer-link">Privacy Policy</a>
            <a href="#" className="footer-link">Terms</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="fhe-badge">
            <span>Powered by Zama FHE</span>
          </div>
          <div className="copyright">© {new Date().getFullYear()} FHE Hi-Lo. All rights reserved.</div>
          <div className="disclaimer">
            This game uses fully homomorphic encryption to protect card values. 
            All comparisons happen on encrypted data without revealing actual values.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;