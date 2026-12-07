import React, { useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { Logo } from '../components/Logo';
import { ThemeIcon, EyeIcon, EyeOffIcon } from '../components/Icons';
import { CloseButton } from '../components/CloseButton';
import { ThemeColors } from '../constants/theme';
import { ApiService } from '../services/api';
import { UserSession } from '../types';

export type LoginMode = 'user' | 'leader' | 'ac';

interface LoginScreenProps {
  theme: ThemeColors;
  onToggleTheme: () => void;
  onLoginSuccess: (user: UserSession, mode: LoginMode) => void;
}

const SAVED_CREDS_KEY = '@isign_saved_creds_v1';

interface SavedCred {
  identifier: string;
  password: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onToggleTheme,
  onLoginSuccess,
}) => {
  const [mode, setMode] = useState<LoginMode>('user');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [savedCreds, setSavedCreds] = useState<Record<string, SavedCred[]>>({});
  const [showSuggestions, setShowSuggestions] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pickingSuggestRef = useRef(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot Password modal state
  const [forgotVisible, setForgotVisible] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetInfo, setResetInfo] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  useEffect(() => {
    ApiService.checkHealth().then(setBackendOnline);
    AsyncStorage.getItem(SAVED_CREDS_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            setSavedCreds(parsed);
          }
        }
      })
      .catch(() => {});
  }, []);

  const modeCreds = savedCreds[mode] || [];
  const filteredCreds = modeCreds.filter((c) => {
    const q = username.trim().toLowerCase();
    return !q || c.identifier.toLowerCase().includes(q);
  });

  const handleSignIn = async () => {
    const cleanInput = username.trim();
    if (!cleanInput || !password) {
      Alert.alert(
        'Required',
        mode === 'ac' ? 'Please enter username/email and password.' : 'Please enter email and password.'
      );
      return;
    }

    if (mode !== 'ac' && !cleanInput.includes('@')) {
      Alert.alert('Email Required', 'Please sign in using your email address.');
      return;
    }

    setLoading(true);
    const result = await ApiService.login(cleanInput, password);
    setLoading(false);

    if (!result.success || !result.user) {
      Alert.alert('Authentication Failed', result.message || 'Incorrect credentials');
      return;
    }

    const user = result.user;

    if (mode === 'ac' && user.role !== 'admin') {
      await ApiService.logout();
      Alert.alert('Access Denied', 'Administrator account is required for Admin Control.');
      return;
    }

    if (mode === 'leader' && user.role !== 'leader') {
      await ApiService.logout();
      Alert.alert('Access Denied', 'Only People Leader accounts can sign in to People Leaders.');
      return;
    }

    if (mode === 'user' && user.role !== 'officer') {
      await ApiService.logout();
      Alert.alert('Access Denied', 'Only Field Officer (User) accounts can sign in to the User side.');
      return;
    }

    try {
      const next = { ...savedCreds };
      const list = (next[mode] || []).filter(
        (c) => c.identifier.toLowerCase() !== cleanInput.toLowerCase()
      );
      if (rememberMe) {
        next[mode] = [{ identifier: cleanInput, password }, ...list].slice(0, 5);
      } else {
        next[mode] = list;
      }
      setSavedCreds(next);
      await AsyncStorage.setItem(SAVED_CREDS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }

    onLoginSuccess(user, mode);
  };

  const handleForgotPassword = () => {
    setResetIdentifier(username.trim());
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setResetInfo('');
    setForgotStep('request');
    setForgotVisible(true);
  };

  const handleRequestResetCode = async () => {
    if (!resetIdentifier.trim()) {
      Alert.alert('Required', 'Please enter your email.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await ApiService.forgotPassword(resetIdentifier.trim());
      setResetInfo(res.message);
      setResetCode('');
      setForgotStep('verify');
    } catch (err: any) {
      Alert.alert('Request Failed', err?.message || 'Could not send reset code.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyResetCode = async () => {
    if (!resetCode.trim()) {
      Alert.alert('Required', 'Enter the 6-digit OTP code from your email.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await ApiService.verifyResetCode(resetIdentifier.trim(), resetCode.trim());
      setResetInfo(res.message);
      setForgotStep('reset');
    } catch (err: any) {
      Alert.alert('Verification Failed', err?.message || 'Invalid or expired OTP code.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!resetCode.trim()) {
      Alert.alert('Required', 'Enter the 6-digit reset code.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Invalid Password', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await ApiService.resetPassword(
        resetIdentifier.trim(),
        resetCode.trim(),
        newPassword
      );
      setForgotVisible(false);
      setPassword('');
      Alert.alert('Success', res.message);
    } catch (err: any) {
      Alert.alert('Reset Failed', err?.message || 'Invalid or expired reset code.');
    } finally {
      setResetBusy(false);
    }
  };

  const buttonLabel =
    mode === 'ac'
      ? 'Sign in as Admin Control'
      : mode === 'leader'
      ? 'Sign in as people leader'
      : 'Sign in as user';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: theme.bg }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Top-right Theme Toggle */}
        <TouchableOpacity
          onPress={onToggleTheme}
          style={[styles.themeBtn, { backgroundColor: theme.card, borderColor: theme.line }]}
          accessibilityLabel="Theme"
        >
          <ThemeIcon size={20} color={theme.ink} />
        </TouchableOpacity>

        <View style={styles.center}>
          <Logo size={124} />
          <Text style={[styles.brand, { color: theme.ink }]}>
            i-<Text style={[styles.brandAccent, { color: theme.clay }]}>Sign</Text>
          </Text>
          <Text style={[styles.sub, { color: theme.mute }]}>
            Parking &amp; Road Sign Data Report
          </Text>

          {backendOnline !== null && (
            <View style={styles.statusBadge}>
              <View
                style={[
                  styles.statusDot,
                  backendOnline
                    ? styles.statusDotOnline
                    : { backgroundColor: theme.mute },
                ]}
              />
              <Text style={[styles.statusText, { color: theme.mute }]}>
                {backendOnline ? 'Backend API connected' : 'Server unreachable'}
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
          {/* Segmented Toggle: User | People Leaders */}
          <View style={styles.seg}>
            <TouchableOpacity
              style={[
                styles.segBtn,
                {
                  borderColor: mode === 'user' ? theme.clay : theme.line,
                  backgroundColor: mode === 'user' ? theme.clay : 'transparent',
                },
              ]}
              onPress={() => setMode('user')}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.segText,
                  { color: mode === 'user' ? theme.on : theme.ink },
                ]}
              >
                User
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segBtn,
                {
                  borderColor: mode === 'leader' ? theme.clay : theme.line,
                  backgroundColor: mode === 'leader' ? theme.clay : 'transparent',
                },
              ]}
              onPress={() => setMode('leader')}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.segText,
                  { color: mode === 'leader' ? theme.on : theme.ink },
                ]}
              >
                People Leaders
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.label, { color: theme.mute }]}>
            {mode === 'ac' ? 'Username or Email' : 'Email'}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.in,
                color: theme.ink,
                borderColor: theme.line,
              },
            ]}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={rememberMe ? (mode === 'ac' ? 'username' : 'email') : 'off'}
            textContentType={mode === 'ac' ? 'username' : 'emailAddress'}
            importantForAutofill={rememberMe ? 'yes' : 'no'}
            placeholder={mode === 'ac' ? 'Enter admin username or email' : 'Enter email'}
            placeholderTextColor={theme.mute}
            value={username}
            onFocus={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              if (rememberMe) setShowSuggestions(true);
            }}
            onBlur={() => {
              blurTimerRef.current = setTimeout(() => {
                if (!pickingSuggestRef.current) setShowSuggestions(false);
              }, 180);
            }}
            onChangeText={(txt) => {
              setUsername(txt);
              if (rememberMe) setShowSuggestions(true);
            }}
          />

          {rememberMe && showSuggestions && filteredCreds.length > 0 && (
            <View
              style={[
                styles.suggestMenu,
                { backgroundColor: theme.card, borderColor: theme.line },
              ]}
              onTouchStart={() => {
                pickingSuggestRef.current = true;
                if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              }}
              onTouchEnd={() => {
                setTimeout(() => {
                  pickingSuggestRef.current = false;
                }, 250);
              }}
            >
              {filteredCreds.map((c, idx) => (
                <TouchableOpacity
                  key={c.identifier}
                  style={[
                    styles.suggestItem,
                    idx < filteredCreds.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: theme.line,
                    },
                  ]}
                  onPress={() => {
                    pickingSuggestRef.current = false;
                    setUsername(c.identifier);
                    setPassword(c.password);
                    setShowSuggestions(false);
                  }}
                >
                  <Text style={[styles.suggestText, { color: theme.ink }]} numberOfLines={1}>
                    {c.identifier}
                  </Text>
                  <Text style={[styles.suggestPassHint, { color: theme.mute }]}>••••••</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={[styles.label, { color: theme.mute }]}>Password</Text>
          <View style={styles.pwWrap}>
            <TextInput
              style={[
                styles.input,
                styles.pwInput,
                {
                  backgroundColor: theme.in,
                  color: theme.ink,
                  borderColor: theme.line,
                },
              ]}
              secureTextEntry={!showPassword}
              autoComplete={rememberMe ? 'password' : 'off'}
              textContentType="password"
              importantForAutofill={rememberMe ? 'yes' : 'no'}
              placeholder="Enter password"
              placeholderTextColor={theme.mute}
              value={password}
              onChangeText={setPassword}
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
            style={styles.rememberRow}
            onPress={() =>
              setRememberMe((v) => {
                const next = !v;
                if (!next) setShowSuggestions(false);
                return next;
              })
            }
            activeOpacity={0.75}
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: rememberMe ? theme.clay : theme.line,
                  backgroundColor: rememberMe ? theme.clay : 'transparent',
                },
              ]}
            >
              {rememberMe && <Text style={styles.checkboxTick}>✓</Text>}
            </View>
            <Text style={[styles.rememberText, { color: theme.ink }]}>
              Remember me (suggest email &amp; password)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: theme.clay }]}
            activeOpacity={0.85}
            onPress={handleSignIn}
            disabled={loading}
          >
            <Text style={[styles.btnText, { color: theme.on }]}>
              {loading ? 'Signing in…' : buttonLabel}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleForgotPassword} style={styles.linkContainer}>
            <Text style={[styles.link, { color: theme.clayDark }]}>Forgot password?</Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Admin Control button */}
        <TouchableOpacity
          style={[
            styles.acBtn,
            {
              borderColor: mode === 'ac' ? theme.clay : theme.line,
              backgroundColor: mode === 'ac' ? theme.clay : 'transparent',
            },
          ]}
          onPress={() => setMode(mode === 'ac' ? 'user' : 'ac')}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.acBtnText,
              { color: mode === 'ac' ? theme.on : theme.ink },
            ]}
          >
            Admin Control
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Forgot / Reset Password Modal */}
      <Modal
        visible={forgotVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ width: '100%', maxHeight: '90%' }}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            >
              <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.line }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.ink }]}>
                {forgotStep === 'request'
                  ? 'Reset password'
                  : forgotStep === 'verify'
                  ? 'Verify OTP code'
                  : 'Set new password'}
              </Text>
              <CloseButton variant="icon" onPress={() => setForgotVisible(false)} theme={theme} />
            </View>

            {forgotStep === 'request' && (
              <>
                <Text style={[styles.sub, { color: theme.mute, textAlign: 'left', marginBottom: 8 }]}>
                  Enter your email address to receive a 6-digit OTP code.
                </Text>
                <Text style={[styles.label, { color: theme.mute }]}>Email</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line },
                  ]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={resetIdentifier}
                  onChangeText={setResetIdentifier}
                  placeholder="Enter email"
                  placeholderTextColor={theme.mute}
                />
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: theme.clay }]}
                  onPress={handleRequestResetCode}
                  disabled={resetBusy}
                >
                  <Text style={[styles.btnText, { color: theme.on }]}>
                    {resetBusy ? 'Sending…' : 'Send OTP code'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {forgotStep === 'verify' && (
              <>
                {!!resetInfo && (
                  <Text style={{ color: theme.clayDark, fontSize: 13, marginBottom: 8 }}>
                    {resetInfo}
                  </Text>
                )}
                <Text style={[styles.label, { color: theme.mute }]}>6-digit OTP Code (from your email)</Text>
                <TextInput
                  style={[
                    styles.input,
                    { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line },
                  ]}
                  keyboardType="numeric"
                  maxLength={6}
                  value={resetCode}
                  onChangeText={setResetCode}
                  placeholder="Paste 6-digit OTP"
                  placeholderTextColor={theme.mute}
                />
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: theme.clay }]}
                  onPress={handleVerifyResetCode}
                  disabled={resetBusy}
                >
                  <Text style={[styles.btnText, { color: theme.on }]}>
                    {resetBusy ? 'Verifying…' : 'Verify OTP'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleRequestResetCode}
                  disabled={resetBusy}
                  style={styles.linkContainer}
                >
                  <Text style={[styles.link, { color: theme.clayDark }]}>Resend OTP code</Text>
                </TouchableOpacity>
              </>
            )}

            {forgotStep === 'reset' && (
              <>
                {!!resetInfo && (
                  <Text style={{ color: theme.clayDark, fontSize: 13, marginBottom: 8 }}>
                    {resetInfo}
                  </Text>
                )}
                <Text style={[styles.label, { color: theme.mute }]}>New Password (6+ characters)</Text>
                <View style={styles.pwWrap}>
                  <TextInput
                    style={[
                      styles.input,
                      styles.pwInput,
                      { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line },
                    ]}
                    secureTextEntry={!showNewPassword}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="New password"
                    placeholderTextColor={theme.mute}
                  />
                  <TouchableOpacity
                    style={styles.pwEye}
                    onPress={() => setShowNewPassword((v) => !v)}
                    accessibilityLabel={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? (
                      <EyeOffIcon size={18} color={theme.mute} />
                    ) : (
                      <EyeIcon size={18} color={theme.mute} />
                    )}
                  </TouchableOpacity>
                </View>
                <Text style={[styles.label, { color: theme.mute }]}>Confirm New Password</Text>
                <View style={styles.pwWrap}>
                  <TextInput
                    style={[
                      styles.input,
                      styles.pwInput,
                      { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line },
                    ]}
                    secureTextEntry={!showConfirmNewPassword}
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    placeholder="Confirm password"
                    placeholderTextColor={theme.mute}
                  />
                  <TouchableOpacity
                    style={styles.pwEye}
                    onPress={() => setShowConfirmNewPassword((v) => !v)}
                    accessibilityLabel={showConfirmNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmNewPassword ? (
                      <EyeOffIcon size={18} color={theme.mute} />
                    ) : (
                      <EyeIcon size={18} color={theme.mute} />
                    )}
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: theme.clay }]}
                  onPress={handleConfirmReset}
                  disabled={resetBusy}
                >
                  <Text style={[styles.btnText, { color: theme.on }]}>
                    {resetBusy ? 'Resetting…' : 'Reset password'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 28,
    maxWidth: 430,
    alignSelf: 'center',
    width: '100%',
  },
  themeBtn: {
    position: 'absolute',
    right: 16,
    top: 12,
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  themeBtnText: {
    fontSize: 18,
  },
  center: {
    alignItems: 'center',
    marginBottom: 14,
    paddingTop: 32,
  },
  brand: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 48,
    marginTop: 16,
    fontWeight: '400',
  },
  brandAccent: {
    fontWeight: '400',
  },
  sub: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusDotOnline: {
    backgroundColor: '#00843D',
  },
  statusText: {
    fontSize: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    width: '100%',
    marginVertical: 10,
  },
  seg: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  segBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segText: {
    fontSize: 15,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    marginTop: 12,
    marginBottom: 4,
  },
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
    width: '100%',
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 16,
  },
  suggestMenu: {
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },
  suggestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  suggestText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  suggestPassHint: {
    fontSize: 12,
    letterSpacing: 1,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxTick: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 16,
  },
  rememberText: {
    fontSize: 13,
  },
  btn: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  linkContainer: {
    alignItems: 'center',
    marginTop: 10,
    minHeight: 36,
    justifyContent: 'center',
  },
  link: {
    fontSize: 14,
  },
  acBtn: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  acBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    maxWidth: 400,
    width: '100%',
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 20,
    fontWeight: '700',
  },
});
