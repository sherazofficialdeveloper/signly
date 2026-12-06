import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MobileHeader } from '../components/MobileHeader';
import { EyeIcon, EyeOffIcon } from '../components/Icons';
import { ThemeColors } from '../constants/theme';
import { ApiService } from '../services/api';
import { StaffUser } from '../types';

interface AdminControlScreenProps {
  theme: ThemeColors;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export const AdminControlScreen: React.FC<AdminControlScreenProps> = ({
  theme,
  onToggleTheme,
  onSignOut,
}) => {
  const [roleTab, setRoleTab] = useState<'officer' | 'leader'>('officer');
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [officerNo, setOfficerNo] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      const list = await ApiService.getUsers();
      setUsers(list);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to load accounts from server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const filteredList = users.filter((u) =>
    roleTab === 'officer' ? u.role === 'officer' : u.role === 'leader'
  );

  const handleSave = async () => {
    const cleanName = name.trim();
    const cleanNo = officerNo.trim();
    const cleanEmail = username.trim().toLowerCase();

    if (!cleanName || !cleanEmail) {
      Alert.alert('Required', 'Enter a full name and email.');
      return;
    }
    if (roleTab === 'officer' && !cleanNo) {
      Alert.alert('Required', 'Enter the officer number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Invalid Password', 'Password needs 6+ characters.');
      return;
    }

    setSaving(true);
    try {
      // Check if an existing account matches by email/username (or officerNo if provided)
      const existing = filteredList.find(
        (u) =>
          u.email?.toLowerCase() === cleanEmail ||
          u.username?.toLowerCase() === cleanEmail ||
          (cleanNo && u.officerNo === cleanNo)
      );

      if (existing) {
        await ApiService.updateUser(existing._id, {
          name: cleanName,
          officerNo: cleanNo || undefined,
          password,
          role: roleTab,
        });
      } else {
        await ApiService.createUser({
          name: cleanName,
          username: cleanEmail,
          email: cleanEmail,
          password,
          officerNo: cleanNo || undefined,
          role: roleTab,
        });
      }

      setName('');
      setOfficerNo('');
      setUsername('');
      setPassword('');
      await loadAccounts();
      Alert.alert('Saved', 'Account saved successfully.');
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save account.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (user: StaffUser) => {
    Alert.alert(
      'Delete Account',
      `Delete ${user.name} (@${user.username})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await ApiService.deleteUser(user._id);
              await loadAccounts();
            } catch (err: any) {
              Alert.alert('Delete Failed', err?.message || 'Could not delete account.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Sticky Header */}
      <MobileHeader
        theme={theme}
        sticky
        left="logo"
        logoSize={36}
        title={
          <>
            i-<Text style={{ color: theme.clay }}>Sign</Text> Admin Control
          </>
        }
        onSignOut={onSignOut}
        onToggleTheme={onToggleTheme}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Create Account Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
          <Text style={[styles.cardTitle, { color: theme.ink }]}>Create account</Text>

          <View style={styles.seg}>
            <TouchableOpacity
              style={[
                styles.segBtn,
                {
                  borderColor: roleTab === 'officer' ? theme.clay : theme.line,
                  backgroundColor: roleTab === 'officer' ? theme.clay : 'transparent',
                },
              ]}
              onPress={() => setRoleTab('officer')}
            >
              <Text style={[styles.segText, { color: roleTab === 'officer' ? theme.on : theme.ink }]}>
                User
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segBtn,
                {
                  borderColor: roleTab === 'leader' ? theme.clay : theme.line,
                  backgroundColor: roleTab === 'leader' ? theme.clay : 'transparent',
                },
              ]}
              onPress={() => setRoleTab('leader')}
            >
              <Text style={[styles.segText, { color: roleTab === 'leader' ? theme.on : theme.ink }]}>
                People Leader
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.label, { color: theme.mute }]}>Full name</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Sarah Nguyen"
            placeholderTextColor={theme.mute}
          />

          <Text style={[styles.label, { color: theme.mute }]}>
            {roleTab === 'officer' ? 'Officer number' : 'Employee number (optional)'}
          </Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
            value={officerNo}
            onChangeText={setOfficerNo}
            keyboardType="numeric"
            placeholder="e.g. 1042"
            placeholderTextColor={theme.mute}
          />

          <Text style={[styles.label, { color: theme.mute }]}>Email</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
            value={username}
            onChangeText={setUsername}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="e.g. sarah.nguyen@council.gov.au"
            placeholderTextColor={theme.mute}
          />

          <Text style={[styles.label, { color: theme.mute }]}>Password (6+ characters)</Text>
          <View style={styles.pwWrap}>
            <TextInput
              style={[styles.input, styles.pwInput, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholder="Minimum 6 characters"
              placeholderTextColor={theme.mute}
            />
            <TouchableOpacity
              style={styles.pwEye}
              onPress={() => setShowPassword((v) => !v)}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOffIcon size={18} color={theme.mute} />
              ) : (
                <EyeIcon size={18} color={theme.mute} />
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: theme.clay }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            <Text style={[styles.btnText, { color: theme.on }]}>
              {saving ? 'Saving…' : 'Save account'}
            </Text>
          </TouchableOpacity>

          <Text style={[styles.mut, { color: theme.mute }]}>
            Saving an existing email updates the account and resets its password.
          </Text>
        </View>

        {/* Accounts List Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
          <Text style={[styles.cardTitle, { color: theme.ink }]}>
            {roleTab === 'officer' ? 'Users' : 'People Leaders'} ({filteredList.length})
          </Text>

          {loading ? (
            <ActivityIndicator color={theme.clay} style={{ marginVertical: 20 }} />
          ) : filteredList.length === 0 ? (
            <Text style={[styles.mut, { color: theme.mute, marginTop: 8 }]}>No accounts yet</Text>
          ) : (
            <View style={{ marginTop: 10 }}>
              <View style={[styles.tableHeader, { borderBottomColor: theme.line }]}>
                <Text style={[styles.th, { color: theme.mute, flex: 1.5 }]}>Name</Text>
                <Text style={[styles.th, { color: theme.mute, flex: 0.9 }]}>
                  {roleTab === 'officer' ? 'No.' : 'Emp. no.'}
                </Text>
                <Text style={[styles.th, { color: theme.mute, flex: 1.3 }]}>Username</Text>
                <Text style={[styles.th, { color: theme.mute, width: 64 }]} />
              </View>

              {filteredList.map((u) => (
                <View key={u._id} style={[styles.tableRow, { borderBottomColor: theme.line }]}>
                  <Text style={[styles.td, { color: theme.ink, flex: 1.5 }]} numberOfLines={1}>
                    {u.name}
                  </Text>
                  <Text style={[styles.td, { color: theme.ink, flex: 0.9 }]} numberOfLines={1}>
                    {u.officerNo || '–'}
                  </Text>
                  <Text style={[styles.td, { color: theme.ink, flex: 1.3 }]} numberOfLines={1}>
                    {u.username}
                  </Text>
                  <TouchableOpacity
                    style={[styles.delBtn, { borderColor: theme.line }]}
                    onPress={() => handleDelete(u)}
                  >
                    <Text style={[styles.delBtnText, { color: theme.ink }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  hd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  hdTitle: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 20,
    fontWeight: '400',
  },
  ib: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ibText: { fontSize: 18 },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
    maxWidth: 430,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  cardTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 18,
    fontWeight: '700',
  },
  seg: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  segBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segText: { fontSize: 15, fontWeight: '600' },
  label: { fontSize: 13, marginTop: 12, marginBottom: 4 },
  pwWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  pwInput: {
    paddingRight: 44,
  },
  pwEye: {
    position: 'absolute',
    right: 6,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  btn: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  btnText: { fontSize: 16, fontWeight: '600' },
  mut: { fontSize: 13, marginTop: 10 },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  th: { fontSize: 12, fontWeight: '600' },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  td: { fontSize: 13 },
  delBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  delBtnText: { fontSize: 12, fontWeight: '600' },
});

