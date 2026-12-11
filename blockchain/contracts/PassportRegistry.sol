// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// Stores only a fingerprint (SHA-256) of each issued CredBridge passport, never the
/// passport data itself. Anyone can read it; only the issuer (the platform wallet) can write.
/// A passport id can be anchored once, so an issued record cannot be overwritten.
contract PassportRegistry {
    struct Anchor {
        bytes32 hash;
        uint64 timestamp;
    }

    address public immutable issuer;
    mapping(bytes32 => Anchor) private anchors;

    event PassportAnchored(bytes32 indexed passportId, bytes32 hash, uint64 timestamp);

    constructor() {
        issuer = msg.sender;
    }

    function anchor(bytes32 passportId, bytes32 hash) external {
        require(msg.sender == issuer, "only issuer");
        require(hash != bytes32(0), "empty hash");
        require(anchors[passportId].timestamp == 0, "already anchored");
        anchors[passportId] = Anchor(hash, uint64(block.timestamp));
        emit PassportAnchored(passportId, hash, uint64(block.timestamp));
    }

    /// Returns the stored fingerprint and anchor time (0 if the passport was never anchored).
    function anchored(bytes32 passportId) external view returns (bytes32 hash, uint64 timestamp) {
        Anchor memory a = anchors[passportId];
        return (a.hash, a.timestamp);
    }

    function matches(bytes32 passportId, bytes32 hash) external view returns (bool) {
        Anchor memory a = anchors[passportId];
        return a.timestamp != 0 && a.hash == hash;
    }
}
