# HiLo: An FHE-based Higher or Lower Card Game 🎴

HiLo is an exciting card game where players predict whether the next card will be higher or lower than the current card, all while ensuring that the game's integrity is secured through **Zama's Fully Homomorphic Encryption technology**. This innovative approach allows players to enjoy a dynamic experience without the risk of cheating, as the dealer's card values remain completely encrypted throughout the game.

## The Deceptive Challenge of Cheating

In traditional card games, the integrity of the dealer's hand is often a point of vulnerability, opening the door to potential cheating. Players may find themselves questioning whether the dealer has manipulated the cards to gain an unfair advantage. This problem undermines the overall gaming experience, leading to mistrust and disappointment.

## Zama’s FHE Solution

By leveraging **Fully Homomorphic Encryption (FHE)**, this project ensures that both the dealer’s and players' card values remain encrypted during the entire game process. Zama's open-source libraries, including **Concrete** and the **zama-fhe SDK**, enable the smart contract to perform complex comparisons on encrypted values without ever decrypting them. This guarantees that the dealer cannot alter the results without detection, ensuring a fair and trustworthy gameplay experience for all participants.

## Core Features

- **Encrypted Card Values**: All card values are encrypted using Zama's FHE technology, ensuring maximum security and fairness.
- **Homomorphic Comparisons**: The smart contract can compare card values without needing to decrypt them, allowing instant game results while maintaining confidentiality.
- **Player Choices**: Players can publicly guess whether the next card will be higher or lower than the current card, all while protected by FHE.
- **Fast-Paced Gameplay**: Designed for quick rounds, the HiLo game mimics the excitement of an arcade-style experience.
- **User-Friendly Interface**: Intuitive card scrolling and selection buttons make the game accessible for all players.

## Technology Stack

- **Zama SDKs**: Utilizing Zama’s **Concrete** and **zama-fhe SDK** for FHE implementations.
- **Smart Contracts**: Written in Solidity for Ethereum-based interactions.
- **Game Logic**: Javascript/Node.js for the server-side game management.
- **Front-End Framework**: React.js or similar for user interface development.
- **Deployment**: Hardhat or Foundry for contract deployment and testing.

## Directory Structure

Here’s a glimpse into the project's structure:

```
/HiLo_FHE_Cards
│
├── contracts
│   └── HiLo_FHE_Cards.sol      # Smart contract logic for the HiLo game
│
├── scripts
│   └── deploy.js                # Script for deploying the contract
│
├── src
│   ├── index.js                 # Entry point for the game application
│   └── components               # UI Components for the game
│
├── test
│   └── HiLo.test.js             # Unit tests for the smart contract
│
├── package.json                  # NPM package metadata
└── README.md                     # Project documentation
```

## Installation Guide

To set up the HiLo game on your local machine, follow these instructions after you have downloaded the project:

1. **Install Node.js**: Make sure you have Node.js installed on your computer. If you don’t have it yet, please download and install it from the official Node.js website.

2. **Install Hardhat or Foundry**: Depending on your preference, install either Hardhat or Foundry for Ethereum development.

3. **Navigate to the Project Directory**: Open your terminal and navigate to the project’s root directory.

4. **Install Dependencies**: Run the following command to install all necessary dependencies, including Zama’s FHE libraries:
   ```bash
   npm install
   ```

5. **Compile Contracts**: Compile the smart contracts with:
   ```bash
   npx hardhat compile
   ```

## Build & Run Guide

Once everything is set up, you can build and run the project with the following steps:

1. **Deploy the Smart Contract**: Execute the deployment script to deploy the contract to your local Ethereum node:
   ```bash
   npx hardhat run scripts/deploy.js
   ```

2. **Start the Local Server**: Launch the front-end application to allow players to participate in the game:
   ```bash
   npm start
   ```

3. **Run Tests**: Before playing, you might want to ensure everything is working correctly by running the tests:
   ```bash
   npx hardhat test
   ```

## Acknowledgements

This project is **Powered by Zama**! We extend our heartfelt gratitude to the Zama team for their groundbreaking work in producing open-source tools that enable secure, confidential blockchain applications. Thanks to their commitment to innovation, developers can create robust and trustworthy gaming experiences like HiLo.

By harnessing the power of Zama’s Fully Homomorphic Encryption technology, we can provide a gaming environment that is not only entertaining but also fair and secure. Enjoy your card game experience with confidence! 🎉