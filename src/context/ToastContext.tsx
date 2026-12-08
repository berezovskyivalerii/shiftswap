import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../components/ui/Typography';
import { colors } from '../theme/colors';

export type ToastVariant = 'success' | 'error' | 'info';

type ToastItem = {
  id: number;
  message: string;
  variant: ToastVariant;
};

type ToastContextValue = {
  showToast: (message: string, variant?: ToastVariant) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [translateY] = useState(() => new Animated.Value(-90));
  const [opacity] = useState(() => new Animated.Value(0));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idCounter = useRef(0);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -90,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'success') => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      idCounter.current += 1;
      setToast({ id: idCounter.current, message, variant });
      translateY.setValue(-40);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          damping: 18,
          stiffness: 220,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        hideToast();
      }, 3200);
    },
    [hideToast, opacity, translateY]
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View
          pointerEvents="box-none"
          style={[styles.overlayContainer, { top: Math.max(insets.top + 10, 16) }]}
        >
          <Animated.View
            style={[
              styles.toastWrapper,
              { opacity, transform: [{ translateY }] },
            ]}
          >
            <Pressable
              accessibilityRole="alert"
              onPress={hideToast}
              style={[
                styles.toastCard,
                toast.variant === 'error' && styles.toastError,
                toast.variant === 'info' && styles.toastInfo,
              ]}
            >
              <View
                style={[
                  styles.iconBadge,
                  toast.variant === 'error' && styles.iconBadgeError,
                  toast.variant === 'info' && styles.iconBadgeInfo,
                ]}
              >
                <AppText
                  style={[
                    styles.iconText,
                    toast.variant === 'error' && styles.iconTextError,
                    toast.variant === 'info' && styles.iconTextInfo,
                  ]}
                >
                  {toast.variant === 'error'
                    ? '!'
                    : toast.variant === 'info'
                      ? 'i'
                      : '✓'}
                </AppText>
              </View>
              <AppText style={styles.toastMessage} numberOfLines={3}>
                {toast.message}
              </AppText>
            </Pressable>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider.');
  }
  return ctx;
}

const styles = StyleSheet.create({
  overlayContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastWrapper: {
    width: '100%',
    maxWidth: 440,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#20251D',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
    gap: 10,
  },
  toastError: {
    backgroundColor: '#4A1D16',
  },
  toastInfo: {
    backgroundColor: '#1F3147',
  },
  iconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeError: {
    backgroundColor: '#F59E8B',
  },
  iconBadgeInfo: {
    backgroundColor: '#9DC4FF',
  },
  iconText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  iconTextError: {
    color: '#4A1D16',
  },
  iconTextInfo: {
    color: '#162538',
  },
  toastMessage: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});
