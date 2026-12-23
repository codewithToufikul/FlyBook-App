// Like button with long-press custom reaction picker (FlyBook reactions).
// Tap = default like toggle. Hold = glass pill popup above the button with
// staggered spring icons; tap a reaction to set it, tap outside to close.
import React, { useRef, useState } from 'react';
import {
  Animated, Dimensions, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { REACTIONS, reactionByKey, ReactionKey } from './reactions';

const { width: SCREEN_W } = Dimensions.get('window');
const POPUP_W = REACTIONS.length * 54 + 16;

interface Props {
  active: boolean;                       // liked (any reaction)
  reaction: ReactionKey | null;          // chosen custom reaction, if any
  inactiveColor: string;
  text: string;                          // label/count shown with no reaction
  showReactionLabel?: boolean;           // Opinion: label; Journal: keep count
  isDark?: boolean;
  disabled?: boolean;
  style?: any;
  textStyle?: any;
  onPress: () => void;
  onSelect: (key: ReactionKey) => void;
}

export default function ReactionButton({
  active, reaction, inactiveColor, text, showReactionLabel = true,
  isDark, disabled, style, textStyle, onPress, onSelect,
}: Props) {
  const btnRef = useRef<View>(null);
  const [visible, setVisible] = useState(false);
  const [anchor, setAnchor] = useState({ x: 12, y: 200 });
  const anims = useRef(REACTIONS.map(() => new Animated.Value(0))).current;
  const popAnim = useRef(new Animated.Value(0)).current;

  const def = reactionByKey(reaction);
  const color = active ? (def?.color ?? '#F43F5E') : inactiveColor;
  const label = active && def && showReactionLabel ? def.label : text;

  const open = () => {
    btnRef.current?.measureInWindow((x, y, w) => {
      const left = Math.max(12, Math.min(x + w / 2 - POPUP_W / 2, SCREEN_W - POPUP_W - 12));
      setAnchor({ x: left, y: y - 96 });
      setVisible(true);
      popAnim.setValue(0);
      anims.forEach(a => a.setValue(0));
      Animated.parallel([
        Animated.spring(popAnim, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }),
        Animated.stagger(35, anims.map(a =>
          Animated.spring(a, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }))),
      ]).start();
    });
  };

  const close = () => setVisible(false);
  const pick = (key: ReactionKey) => { close(); onSelect(key); };

  return (
    <>
      <View ref={btnRef} collapsable={false} style={style}>
        <TouchableOpacity
          style={[styles.btn, active && { backgroundColor: color + '1A' }]}
          onPress={onPress}
          onLongPress={open}
          delayLongPress={280}
          activeOpacity={0.7}
          disabled={disabled}
        >
          <Ionicons name={active ? (def?.icon ?? 'heart') : 'heart-outline'} size={21} color={color} />
          <Text style={[styles.label, textStyle, { color }]}>{label}</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close}>
          <Animated.View
            style={[
              styles.popup,
              {
                left: anchor.x,
                top: Math.max(48, anchor.y),
                backgroundColor: isDark ? 'rgba(19,31,51,0.94)' : 'rgba(255,255,255,0.94)',
                borderColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(20,80,180,0.14)',
                opacity: popAnim,
                transform: [
                  { translateY: popAnim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
                  { scale: popAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
                ],
              },
            ]}
          >
            {REACTIONS.map((r, i) => {
              const selected = reaction === r.key && active;
              return (
                <Animated.View
                  key={r.key}
                  style={{
                    opacity: anims[i],
                    transform: [
                      { translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
                      { scale: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                    ],
                  }}
                >
                  <TouchableOpacity
                    style={[
                      styles.item,
                      { backgroundColor: r.color + '1A' },
                      selected && { borderWidth: 2, borderColor: r.color },
                    ]}
                    onPress={() => pick(r.key)}
                    activeOpacity={0.75}
                  >
                    <Ionicons name={r.icon} size={24} color={r.color} />
                  </TouchableOpacity>
                  <Text style={[styles.itemLabel, { color: isDark ? '#C7D5EA' : '#5B6B82' }]} numberOfLines={1}>
                    {r.label}
                  </Text>
                </Animated.View>
              );
            })}
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, marginVertical: 4, marginHorizontal: 4,
    borderRadius: 999, gap: 6,
  },
  label: { fontSize: 13, fontWeight: '700' },
  popup: {
    position: 'absolute', width: POPUP_W,
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: 8, paddingTop: 10, paddingBottom: 8,
    borderRadius: 999, borderWidth: 1,
    shadowColor: '#0F1B2D', shadowOpacity: 0.16, shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  item: {
    width: 46, height: 46, borderRadius: 23,
    alignItems: 'center', justifyContent: 'center',
  },
  itemLabel: { fontSize: 9, fontWeight: '600', textAlign: 'center', marginTop: 3, width: 54 },
});
