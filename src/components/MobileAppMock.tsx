
import React from 'react';

// This file simulates the React Native Mobile App code structure
// In a real repo, this would be in a separate /mobile folder

export const MobileAppCode = `
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Audio } from 'expo-av'; // Voice handling
import { RaindropClient } from './RaindropClient';

export default function RaindropMobile() {
  const [isRecording, setIsRecording] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [scale] = useState(new Animated.Value(1));

  useEffect(() => {
    // Check network status
    // NetInfo.addEventListener(state => setOfflineMode(!state.isConnected));
  }, []);

  const handlePressIn = async () => {
    Animated.spring(scale, { toValue: 0.9, useNativeDriver: true }).start();
    setIsRecording(true);
    if (offlineMode) {
      // Use WASM Inference
      await RaindropClient.startLocalSTT();
    } else {
      await RaindropClient.connectStream();
    }
  };

  const handlePressOut = async () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
    setIsRecording(false);
    await RaindropClient.stopStream();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Raindrop OS</Text>
        {offlineMode && <View style={styles.badge}><Text style={styles.badgeText}>OFFLINE</Text></View>}
      </View>
      
      <View style={styles.visualizer}>
        {/* Waveform Component would go here */}
        <Text style={styles.prompt}>Hold to Speak</Text>
      </View>

      <TouchableOpacity
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.micButtonWrapper}
      >
        <Animated.View style={[styles.micButton, { transform: [{ scale }] }]}>
          <Text style={styles.micIcon}>{isRecording ? '🛑' : '🎙️'}</Text>
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a0a12', alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', top: 60, alignItems: 'center' },
  title: { color: 'white', fontSize: 24, fontWeight: 'bold' },
  badge: { backgroundColor: '#f59e0b', paddingHorizontal: 8, borderRadius: 4, marginTop: 4 },
  badgeText: { fontSize: 10, fontWeight: 'bold' },
  visualizer: { marginBottom: 100 },
  prompt: { color: '#6b7280' },
  micButtonWrapper: { position: 'absolute', bottom: 60 },
  micButton: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#00d4ff', alignItems: 'center', justifyContent: 'center', shadowColor: '#00d4ff', shadowRadius: 20, shadowOpacity: 0.5 },
  micIcon: { fontSize: 32 }
});
`;

const MobileAppMock: React.FC = () => {
  return (
    <div className="p-8 max-w-4xl mx-auto">
       <h2 className="text-2xl font-bold text-white mb-4">📱 Mobile App Source (React Native)</h2>
       <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 overflow-auto max-h-[600px]">
         <pre className="text-xs text-green-400 font-mono whitespace-pre">{MobileAppCode}</pre>
       </div>
    </div>
  );
};

export default MobileAppMock;
