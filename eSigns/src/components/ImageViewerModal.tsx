import React from 'react';
import { Modal, View, Image, StyleSheet, Pressable } from 'react-native';
import { CloseButton } from './CloseButton';

interface ImageViewerModalProps {
  uri: string | null;
  onClose: () => void;
}

export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({ uri, onClose }) => {
  if (!uri) return null;

  return (
    <Modal
      visible={uri !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <CloseButton variant="pill" onPress={onClose} style={styles.closeBtn} />
        <Image source={{ uri }} style={styles.image} resizeMode="contain" />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 44,
    right: 20,
    zIndex: 10,
  },
  image: {
    width: '100%',
    height: '82%',
  },
});

