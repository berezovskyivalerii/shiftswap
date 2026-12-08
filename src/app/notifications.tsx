import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SubScreenHeader } from '../components/ui/ScreenHeader';
import { PillBadge } from '../components/ui/StatusBadge';
import { AppText } from '../components/ui/Typography';
import { useSession } from '../context/SessionContext';
import { useToast } from '../context/ToastContext';
import { colors } from '../theme/colors';
import { NOTIFICATION_TYPE_LABELS } from '../types/models';

export default function NotificationsScreen() {
  const {
    activeUser,
    visibleNotifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    clearVisibleNotifications,
  } = useSession();
  const { showToast } = useToast();

  if (!activeUser) return null;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title="Уведомления"
          subtitle={`Филиал ${activeUser.branchCode} · непрочитанных: ${unreadNotificationsCount}`}
          rightActionLabel={
            unreadNotificationsCount > 0 ? 'Прочитать все' : undefined
          }
          onRightAction={
            unreadNotificationsCount > 0
              ? () => {
                  markAllNotificationsRead();
                  showToast('Все уведомления отмечены прочитанными.', 'info');
                }
              : undefined
          }
        />

        {visibleNotifications.length > 0 ? (
          <>
            {visibleNotifications.map((item) => {
              const isRead = item.readByUserIds.includes(activeUser.id);
              const tone =
                item.type === 'SWAP_APPROVED'
                  ? 'lime'
                  : item.type === 'SWAP_REJECTED'
                    ? 'danger'
                    : item.type === 'SHIFT_CLAIMED'
                      ? 'info'
                      : 'warning';

              return (
                <View
                  key={item.id}
                  style={[styles.notifCard, !isRead && styles.notifCardUnread]}
                >
                  <View style={styles.topRow}>
                    <PillBadge
                      label={NOTIFICATION_TYPE_LABELS[item.type]}
                      tone={tone}
                    />
                    <View style={styles.timeRow}>
                      {!isRead ? <View style={styles.unreadDot} /> : null}
                      <AppText style={styles.timeText}>
                        {new Date(item.createdAt).toLocaleString('ru-RU', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </AppText>
                    </View>
                  </View>

                  <AppText style={styles.messageText}>{item.message}</AppText>
                </View>
              );
            })}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                clearVisibleNotifications();
                showToast('Список уведомлений очищен.', 'info');
              }}
              style={styles.clearBtn}
            >
              <AppText style={styles.clearBtnText}>
                Очистить историю уведомлений
              </AppText>
            </Pressable>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <AppText style={styles.emptyIcon}>🔔</AppText>
            <AppText style={styles.emptyTitle}>Пока тихо</AppText>
            <AppText style={styles.emptySub}>
              Здесь появятся пуши о свободных сменах, откликах коллег и решениях
              руководителя.
            </AppText>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 32,
  },
  notifCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  notifCardUnread: {
    borderColor: colors.limeBorder,
    backgroundColor: '#FCFDF9',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#78AD28',
  },
  timeText: {
    color: colors.textMuted,
    fontSize: 11,
  },
  messageText: {
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  clearBtn: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 5,
  },
});
