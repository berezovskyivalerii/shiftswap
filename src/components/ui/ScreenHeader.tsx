import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '../../context/SessionContext';
import { colors } from '../../theme/colors';
import { AppText } from './Typography';

export function BrandTopBar({
  rightSlot,
  showNotifications = true,
}: {
  rightSlot?: React.ReactNode;
  showNotifications?: boolean;
}) {
  const { unreadNotificationsCount } = useSession();

  return (
    <View style={styles.brandBar}>
      <View style={styles.brandLeft}>
        <View style={styles.brandMark}>
          <AppText style={styles.brandMarkText}>S</AppText>
        </View>
        <AppText style={styles.brandName}>shiftswap</AppText>
      </View>

      <View style={styles.rightActions}>
        {rightSlot}
        {showNotifications ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Уведомления"
            onPress={() => router.push('/notifications')}
            style={styles.bellBtn}
          >
            <AppText style={styles.bellIcon}>🔔</AppText>
            {unreadNotificationsCount > 0 ? (
              <View style={styles.badge}>
                <AppText style={styles.badgeText}>
                  {unreadNotificationsCount > 9
                    ? '9+'
                    : unreadNotificationsCount}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function SubScreenHeader({
  title,
  subtitle,
  rightActionLabel,
  onRightAction,
}: {
  title: string;
  subtitle?: string;
  rightActionLabel?: string;
  onRightAction?: () => void;
}) {
  return (
    <View style={styles.subHeader}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Назад"
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/');
          }
        }}
        style={styles.backBtn}
      >
        <AppText style={styles.backArrow}>←</AppText>
      </Pressable>

      <View style={styles.subTitleWrap}>
        <AppText style={styles.subTitle} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText style={styles.subSubtitle} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {rightActionLabel && onRightAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRightAction}
          style={styles.rightPill}
        >
          <AppText style={styles.rightPillText}>{rightActionLabel}</AppText>
        </Pressable>
      ) : (
        <View style={styles.backSpacer} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  brandMarkText: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  brandName: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellIcon: {
    fontSize: 16,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.lime,
    borderWidth: 1.5,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: colors.textPrimary,
    fontSize: 9,
    fontWeight: '800',
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    gap: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  subTitleWrap: {
    flex: 1,
  },
  subTitle: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '800',
  },
  subSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  rightPill: {
    borderRadius: 12,
    backgroundColor: colors.limeTint,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  rightPillText: {
    color: colors.limeAccentText,
    fontSize: 11,
    fontWeight: '800',
  },
  backSpacer: {
    width: 40,
  },
});
