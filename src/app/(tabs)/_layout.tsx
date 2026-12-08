import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/ui/Typography';
import { useSession } from '../../context/SessionContext';
import { colors } from '../../theme/colors';

const TAB_CONFIG: Record<string, { label: string; icon: string }> = {
  index: { label: 'Главная', icon: '⌂' },
  schedule: { label: 'График', icon: '▦' },
  swaps: { label: 'Обмены', icon: '⇄' },
  profile: { label: 'Профиль', icon: '○' },
};

export default function TabsLayout() {
  const { activeUser, shiftSlots } = useSession();
  const insets = useSafeAreaInsets();

  const swapsBadgeCount = activeUser
    ? shiftSlots.filter((slot) => {
        if (slot.branchCode !== activeUser.branchCode) return false;
        if (activeUser.role === 'manager') {
          return slot.status === 'PENDING_APPROVAL';
        }
        return (
          slot.assignedEmployeeId !== activeUser.id &&
          (slot.status === 'OPEN_MARKET' || slot.status === 'SWAP_REQUESTED')
        );
      }).length
    : 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
      tabBar={({ state, navigateToTab }) => (
        <View style={styles.outerWrap}>
          <View
            style={[
              styles.tabBar,
              { paddingBottom: Math.max(insets.bottom, 8) },
            ]}
          >
            {state.routes.map((route, index) => {
              const cfg = TAB_CONFIG[route.name];
              if (!cfg) return null;
              const selected = state.index === index;
              const showBadge = route.name === 'swaps' && swapsBadgeCount > 0;

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={styles.tabButton}
                  onPress={() => {
                    if (!selected) {
                      navigateToTab(route.key);
                    }
                  }}
                >
                  <View
                    style={[
                      styles.tabIcon,
                      selected && styles.tabIconSelected,
                    ]}
                  >
                    <AppText
                      style={[
                        styles.tabIconText,
                        selected && styles.tabIconTextSelected,
                      ]}
                    >
                      {cfg.icon}
                    </AppText>
                    {showBadge ? (
                      <View style={styles.tabBadge}>
                        <AppText style={styles.tabBadgeText}>
                          {swapsBadgeCount > 9 ? '9+' : swapsBadgeCount}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                  <AppText
                    style={[
                      styles.tabLabel,
                      selected && styles.tabLabelSelected,
                    ]}
                  >
                    {cfg.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Главная' }} />
      <Tabs.Screen name="schedule" options={{ title: 'График' }} />
      <Tabs.Screen name="swaps" options={{ title: 'Обмены' }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    backgroundColor: colors.bg,
  },
  tabBar: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 9,
    paddingHorizontal: 9,
    shadowColor: '#272D22',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    minWidth: 40,
    height: 28,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconSelected: {
    backgroundColor: '#D8F3A5',
  },
  tabIconText: {
    color: '#899087',
    fontSize: 19,
    lineHeight: 23,
    fontWeight: '700',
  },
  tabIconTextSelected: {
    color: '#415A25',
  },
  tabBadge: {
    position: 'absolute',
    top: -3,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#20251D',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    color: colors.lime,
    fontSize: 9,
    fontWeight: '800',
  },
  tabLabel: {
    color: '#949990',
    fontSize: 10,
    marginTop: 2,
  },
  tabLabelSelected: {
    color: '#4F6A2C',
    fontWeight: '800',
  },
});
