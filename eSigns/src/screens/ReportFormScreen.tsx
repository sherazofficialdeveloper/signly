import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  ActionSheetIOS,
  Platform,
  Linking,
  PermissionsAndroid,
  NativeModules,
  ActivityIndicator,
} from 'react-native';
import { Logo } from '../components/Logo';
import { MobileHeader } from '../components/MobileHeader';
import {
  ArrowDirectionIcon,
  MenuIcon,
  ThemeIcon,
  LogoutIcon,
  LocationIcon,
  RefreshIcon,
  ChevronDownIcon,
  parseArrowOptionLabel,
} from '../components/Icons';
import { SignPlate } from '../components/SignPlate';
import { CustomPickerModal } from '../components/CustomPickerModal';
import { SearchableDropdown } from '../components/SearchableDropdown';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { ThemeColors } from '../constants/theme';
import {
  SUBURB_STREETS,
  CLIENTS,
  STYPES,
  SPEEDS,
  DAYS,
  TIMES,
  ARROW_OPTIONS,
  SIDES,
  WEEKDAYS,
  getRulesForSignType,
} from '../constants/data';
import { SignReport, Sign, Condition, ClientItem } from '../types';
import { ApiService } from '../services/api';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

interface ReportFormScreenProps {
  theme: ThemeColors;
  editReport: SignReport | null;
  onOpenReportsList: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onSubmitSuccess: (report: SignReport) => void;
}

const generateRandomId = (length: number): string => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let res = '';
  for (let i = 0; i < length; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return res;
};

const createEmptyCondition = (_signType?: string): Condition => {
  return {
    rule: '',
    custom: '',
    speed: '',
    arrow: '',
    day: '',
    dayText: '',
    days: [],
    time: '',
    timeText: '',
    start: '08:00',
    end: '18:00',
  };
};

const createEmptySign = (): Sign => ({
  type: '',
  conds: [createEmptyCondition(STYPES[0])],
});

export const ReportFormScreen: React.FC<ReportFormScreenProps> = ({
  theme,
  editReport,
  onOpenReportsList,
  onToggleTheme,
  onSignOut,
  onSubmitSuccess,
}) => {
  // Form State
  const [client, setClient] = useState('');
  const [suburb, setSuburb] = useState('');
  const [street, setStreet] = useState('');
  const [fromStreet, setFromStreet] = useState('');
  const [toStreet, setToStreet] = useState('');
  const [side, setSide] = useState('');
  const [paymentAreaNo, setPaymentAreaNo] = useState('');
  const [address, setAddress] = useState('');
  const [gps, setGps] = useState('');
  const [notes, setNotes] = useState('');
  const [signs, setSigns] = useState<Sign[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [fetchingGps, setFetchingGps] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiClients, setApiClients] = useState<ClientItem[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);

  useEffect(() => {
    ApiService.getClients()
      .then(list => {
        if (Array.isArray(list)) setApiClients(list);
      })
      .catch(() => {});
  }, []);

  // Picker Modal State
  const [pickerConfig, setPickerConfig] = useState<{
    visible: boolean;
    title: string;
    options: (string | { label: string; value: string })[];
    selectedValue: string;
    emptyMessage?: string;
    onSelect: (val: string) => void;
  }>({
    visible: false,
    title: '',
    options: [],
    selectedValue: '',
    emptyMessage: undefined,
    onSelect: () => {},
  });

  // Populate if editing
  // Populate if editing, or reset when starting new report
  useEffect(() => {
    if (editReport) {
      setClient(editReport.client || 'City of Greater Geelong');
      setSuburb(editReport.suburb || '');
      setStreet(editReport.street || '');
      setFromStreet(editReport.from || '');
      setToStreet(editReport.to || '');
      setSide(editReport.side || '');
      setPaymentAreaNo(editReport.paymentAreaNo || '');
      setAddress(editReport.address || '');
      setGps(editReport.gps || '');
      setNotes(editReport.notes || '');
      setSigns(
        editReport.signs && editReport.signs.length > 0
          ? JSON.parse(JSON.stringify(editReport.signs))
          : []
      );
      setPhotos(editReport.photos ? [...editReport.photos] : []);
      setErrorMsg('');
    } else {
      setClient('');
      setSuburb('');
      setStreet('');
      setFromStreet('');
      setToStreet('');
      setSide('');
      setPaymentAreaNo('');
      setAddress('');
      setGps('');
      setNotes('');
      setSigns([]);
      setPhotos([]);
      setErrorMsg('');
    }
  }, [editReport]);

  const clientList = CLIENTS;

  const availableSuburbs = useMemo(() => {
    if (!client) return [];
    const matched = apiClients.find(
      c => c.name.trim().toLowerCase() === client.trim().toLowerCase()
    );
    if (matched) {
      return [...(matched.suburbs || [])].sort();
    }
    if (client === 'City of Greater Geelong') {
      return Object.keys(SUBURB_STREETS).sort();
    }
    return [];
  }, [client, apiClients]);

  const streetList = useMemo(() => {
    if (!suburb || !availableSuburbs.includes(suburb)) return [];
    return SUBURB_STREETS[suburb] ? [...SUBURB_STREETS[suburb]].sort() : [];
  }, [suburb, availableSuburbs]);

  const openPicker = (
    title: string,
    options: (string | { label: string; value: string })[],
    selectedValue: string,
    onSelect: (val: string) => void,
    emptyMessage?: string
  ) => {
    setPickerConfig({
      visible: true,
      title,
      options,
      selectedValue,
      emptyMessage,
      onSelect,
    });
  };

  // Sign manipulation
  const addSign = () => {
    setSigns(prev => [...prev, createEmptySign()]);
  };

  const removeSign = (index: number) => {
    setSigns(prev => prev.filter((_, i) => i !== index));
  };

  const updateSignType = (index: number, val: string) => {
    setSigns(prev => {
      const copy = [...prev];
      const validRules = getRulesForSignType(val);
      const newConds = copy[index].conds.map(c => {
        if (c.rule && !validRules.includes(c.rule)) {
          return { ...c, rule: '' };
        }
        return c;
      });
      copy[index] = { ...copy[index], type: val, conds: newConds };
      return copy;
    });
  };

  const addCondition = (signIndex: number) => {
    setSigns(prev => {
      const copy = [...prev];
      copy[signIndex] = {
        ...copy[signIndex],
        conds: [
          ...copy[signIndex].conds,
          createEmptyCondition(copy[signIndex].type),
        ],
      };
      return copy;
    });
  };

  const removeCondition = (signIndex: number, condIndex: number) => {
    setSigns(prev => {
      const copy = [...prev];
      const newConds = copy[signIndex].conds.filter((_, i) => i !== condIndex);
      copy[signIndex] = {
        ...copy[signIndex],
        conds: newConds.length > 0 ? newConds : [createEmptyCondition(copy[signIndex].type)],
      };
      return copy;
    });
  };

  const updateCondition = (
    signIndex: number,
    condIndex: number,
    field: keyof Condition,
    val: any
  ) => {
    setSigns(prev => {
      const copy = [...prev];
      copy[signIndex].conds[condIndex] = {
        ...copy[signIndex].conds[condIndex],
        [field]: val,
      };
      return [...copy];
    });
  };

  const toggleDayChip = (signIndex: number, condIndex: number, day: string) => {
    const currentChips = signs[signIndex].conds[condIndex].days || [];
    const exists = currentChips.includes(day);
    const newChips = exists
      ? currentChips.filter(d => d !== day)
      : [...currentChips, day];
    updateCondition(signIndex, condIndex, 'days', newChips);
  };

  // Location / GPS (Real live device location)
  const handleUseMyLocation = async () => {
    setFetchingGps(true);
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'i-Sign needs access to your GPS location to tag sign reports.',
            buttonPositive: 'Allow',
            buttonNegative: 'Cancel',
          }
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Denied', 'Location permission is required to fetch GPS coordinates.');
          setFetchingGps(false);
          return;
        }
      }

      const LocationModule = NativeModules.LocationModule;
      if (LocationModule && typeof LocationModule.getCurrentPosition === 'function') {
        const coords = await LocationModule.getCurrentPosition();
        const mapsUrl = `https://www.google.com/maps?q=${Number(coords.latitude).toFixed(6)},${Number(coords.longitude).toFixed(6)}`;
        setGps(mapsUrl);
      } else if ((globalThis as any)?.navigator?.geolocation) {
        await new Promise<void>((resolve, reject) => {
          (globalThis as any).navigator.geolocation.getCurrentPosition(
            (pos: any) => {
              const lat = Number(pos.coords.latitude).toFixed(6);
              const lng = Number(pos.coords.longitude).toFixed(6);
              setGps(`https://www.google.com/maps?q=${lat},${lng}`);
              resolve();
            },
            (err: any) => reject(err),
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
          );
        });
      } else {
        Alert.alert('Unavailable', 'GPS module is not available on this device.');
      }
    } catch (err: any) {
      Alert.alert(
        'Location Error',
        err?.message || 'Could not fetch current location. Please check GPS settings.'
      );
    } finally {
      setFetchingGps(false);
    }
  };

  const handleOpenMaps = () => {
    if (gps) {
      Linking.openURL(gps).catch(() => {
        Alert.alert('Error', 'Unable to open maps link.');
      });
    }
  };

  // Photo actions
  const handleAddPhoto = () => {
    if (photos.length >= 5) {
      Alert.alert('Limit Reached', 'You can upload up to 5 photos per report.');
      return;
    }

    const options = ['Take Photo', 'Choose from Library', 'Add Sample Photo', 'Cancel'];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: 3 },
        idx => {
          if (idx === 0) openCamera();
          else if (idx === 1) openGallery();
          else if (idx === 2) addSamplePhoto();
        }
      );
    } else {
      Alert.alert('Add Photo', 'Select image source:', [
        { text: 'Take Photo', onPress: openCamera },
        { text: 'Choose from Library', onPress: openGallery },
        { text: 'Add Sample Photo', onPress: addSamplePhoto },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  const openCamera = async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'i-Sign needs camera access to take sign photos.',
            buttonPositive: 'Allow',
            buttonNegative: 'Cancel',
          }
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Camera Permission', 'Camera permission is required to take a photo.');
          return;
        }
      }

      const result = await launchCamera({
        mediaType: 'photo',
        maxWidth: 480,
        maxHeight: 480,
        quality: 0.7,
        includeBase64: true,
        saveToPhotos: false,
      });

      if (result.didCancel) return;
      if (result.errorCode) {
        Alert.alert('Camera Error', result.errorMessage || `Unable to open camera (${result.errorCode}).`);
        return;
      }

      const asset = result.assets?.[0];
      const photoUri = asset?.base64
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset?.uri;
      if (photoUri) {
        setPhotos(p => [...p, photoUri].slice(0, 5));
      } else {
        Alert.alert('Camera Error', 'No photo was captured.');
      }
    } catch (e: any) {
      Alert.alert('Camera Error', e?.message || 'Unable to launch camera.');
    }
  };

  const openGallery = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        maxWidth: 480,
        maxHeight: 480,
        quality: 0.7,
        includeBase64: true,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        Alert.alert('Gallery Error', result.errorMessage || `Unable to open gallery (${result.errorCode}).`);
        return;
      }
      const asset = result.assets?.[0];
      const photoUri = asset?.base64
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset?.uri;
      if (photoUri) {
        setPhotos(p => [...p, photoUri].slice(0, 5));
      }
    } catch (e: any) {
      Alert.alert('Gallery Error', e?.message || 'Unable to open gallery.');
    }
  };

  const addSamplePhoto = () => {
    const sampleUri =
      'https://images.unsplash.com/photo-1572949645841-094f3a9c4c94?w=480&q=70';
    setPhotos(p => [...p, sampleUri]);
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  // Submission Validation
  const handleSubmit = async () => {
    if (!client || !suburb || !street || !side) {
      setErrorMsg('Please complete the required fields (client, suburb, street, side).');
      return;
    }

    const hasValidSigns =
      signs.length > 0 && signs.some(s => s.type && s.type.trim().length > 0);
    if (!hasValidSigns) {
      setErrorMsg('Add at least one sign and choose its type.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateStr = `${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;

    // Matching format from eSigns (1).html: ldate(now).slice(2).replace(/-/g,'')+rnd(4)
    const ref = editReport ? editReport.ref : `${dateStr}${generateRandomId(4)}`;
    const signCode = editReport
      ? editReport.signCode || editReport.code || `SGN-${generateRandomId(4)}-${generateRandomId(4)}`
      : `SGN-${generateRandomId(4)}-${generateRandomId(4)}`;

    const cleanSigns = signs.filter(s => s.type);

    const reportData: SignReport = {
      ref,
      signCode,
      code: signCode,
      created: editReport ? editReport.created || editReport.submitted : now.toISOString(),
      submitted: editReport ? editReport.submitted : now.toISOString(),
      updated: editReport ? now.toISOString() : null,
      client,
      suburb,
      street,
      from: fromStreet,
      to: toStreet,
      side,
      paymentAreaNo: paymentAreaNo.trim(),
      address,
      gps,
      notes,
      signs: cleanSigns,
      photoCount: photos.length,
      photos,
    };

    const saveRes = editReport
      ? await ApiService.updateReport(ref, reportData)
      : await ApiService.saveReport(reportData);

    const finalReport: SignReport = saveRes.data
      ? {
          ...reportData,
          qrToken: saveRes.data.qrToken || reportData.qrToken,
          qrTokenRevoked: saveRes.data.qrTokenRevoked,
          updated: saveRes.data.updated ?? reportData.updated,
        }
      : reportData;

    setIsSubmitting(false);
    onSubmitSuccess(reportData);
    onSubmitSuccess(finalReport);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <MobileHeader
        sticky
        theme={theme}
        left="logo"
        logoSize={34}
        title={editReport ? 'Edit report' : 'New sign report'}
        rightExtra={
          <TouchableOpacity
            style={[styles.ico, { backgroundColor: theme.card, borderColor: theme.line }]}
            onPress={onOpenReportsList}
            accessibilityRole="button"
            accessibilityLabel="Submitted Reports"
          >
            <MenuIcon size={20} color={theme.ink} />
          </TouchableOpacity>
        }
        onSignOut={onSignOut}
        onToggleTheme={onToggleTheme}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
        scrollEnabled={!dropdownOpen}
      >

      {/* Main Details Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
        {/* Client Name Dropdown */}
        <Text style={[styles.label, { color: theme.mute }]}>
          Client name <Text style={{ color: theme.clay }}>*</Text>
        </Text>
        <TouchableOpacity
          style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
          onPress={() =>
            openPicker('Client name', clientList, client, val => {
              if (val !== client) {
                setClient(val);
                setSuburb('');
                setStreet('');
                setFromStreet('');
                setToStreet('');
              }
            })
          }
        >
          <Text style={[styles.pickerValue, { color: client ? theme.ink : theme.mute }]}>
            {client || 'Select client'}
          </Text>
          <ChevronDownIcon size={16} color={theme.mute} />
        </TouchableOpacity>

        {/* Suburb Dropdown (Client-scoped inline searchable combobox) */}
        <View style={{ zIndex: 40 }}>
          <Text style={[styles.label, { color: theme.mute }]}>
            Suburb ({availableSuburbs.length} available){' '}
            <Text style={{ color: theme.clay }}>*</Text>
          </Text>
          <SearchableDropdown
            value={suburb}
            options={availableSuburbs}
            placeholder={
              !client
                ? 'Select client first'
                : availableSuburbs.length
                ? 'Type to search suburb…'
                : 'No suburbs for this client'
            }
            emptyMessage={`No suburbs available for ${client}`}
            theme={theme}
            disabled={!client}
            onDisabledPress={() => Alert.alert('Notice', 'Please select a client first.')}
            onOpenChange={setDropdownOpen}
            onSelect={val => {
              setSuburb(val);
              setStreet('');
              setFromStreet('');
              setToStreet('');
            }}
          />
        </View>

        {/* Street Name Dropdown (Dependent inline searchable combobox) */}
        <View style={{ zIndex: 30 }}>
          <Text style={[styles.label, { color: theme.mute }]}>
            Street name ({streetList.length} streets){' '}
            <Text style={{ color: theme.clay }}>*</Text>
          </Text>
          <SearchableDropdown
            value={street}
            options={streetList}
            placeholder={suburb ? 'Type to search street…' : 'Select suburb first'}
            emptyMessage="No streets available for this suburb"
            theme={theme}
            disabled={!suburb}
            onDisabledPress={() => Alert.alert('Notice', 'Please select a suburb first.')}
            onOpenChange={setDropdownOpen}
            onSelect={setStreet}
          />
        </View>

        {/* Between Street (From) - full width like i-Sign.html, with search */}
        <View style={{ zIndex: 25 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Between street (from)</Text>
          <SearchableDropdown
            value={fromStreet}
            options={['Dead End', ...streetList.filter(st => st !== 'Dead End')]}
            placeholder={suburb ? 'Type to search street…' : 'Select suburb first'}
            emptyMessage="No streets available for this suburb"
            theme={theme}
            disabled={!suburb}
            onDisabledPress={() => Alert.alert('Notice', 'Please select a suburb first.')}
            onOpenChange={setDropdownOpen}
            onSelect={setFromStreet}
          />
        </View>

        {/* Between Street (To) - full width like i-Sign.html, with search */}
        <View style={{ zIndex: 20 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Between street (to)</Text>
          <SearchableDropdown
            value={toStreet}
            options={['Dead End', ...streetList.filter(st => st !== 'Dead End')]}
            placeholder={suburb ? 'Type to search street…' : 'Select suburb first'}
            emptyMessage="No streets available for this suburb"
            theme={theme}
            disabled={!suburb}
            onDisabledPress={() => Alert.alert('Notice', 'Please select a suburb first.')}
            onOpenChange={setDropdownOpen}
            onSelect={setToStreet}
          />
        </View>

        {/* Side of Street & Payment Area No. on same row */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: theme.mute }]}>
              Side of the street <Text style={{ color: theme.clay }}>*</Text>
            </Text>
            <TouchableOpacity
              style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
              onPress={() => openPicker('Side of the street', SIDES, side, setSide)}
            >
              <Text style={[styles.pickerValue, { color: side ? theme.ink : theme.mute }]}>
                {side || 'Select side'}
              </Text>
              <ChevronDownIcon size={16} color={theme.mute} />
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: theme.mute }]}>Payment area no.</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.bg,
                  color: theme.ink,
                  borderColor: theme.line,
                },
              ]}
              placeholder="Optional"
              placeholderTextColor={theme.mute}
              value={paymentAreaNo}
              onChangeText={setPaymentAreaNo}
            />
          </View>
        </View>

        {/* Address */}
        <Text style={[styles.label, { color: theme.mute }]}>Address (if known)</Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.bg,
              color: theme.ink,
              borderColor: theme.line,
            },
          ]}
          placeholder="e.g. 120 Ryrie Street"
          placeholderTextColor={theme.mute}
          value={address}
          onChangeText={setAddress}
        />

        {/* GPS location link */}
        <Text style={[styles.label, { color: theme.mute }]}>GPS location link</Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.bg,
              color: theme.ink,
              borderColor: theme.line,
            },
          ]}
          placeholder="https://www.google.com/maps?q=lat,lng"
          placeholderTextColor={theme.mute}
          value={gps}
          onChangeText={setGps}
        />
        <View style={styles.gpsRow}>
          <TouchableOpacity
            style={[styles.smBtn, { borderColor: theme.line, flexDirection: 'row', alignItems: 'center', gap: 6 }]}
            onPress={handleUseMyLocation}
            disabled={fetchingGps}
          >
            {fetchingGps ? (
              <ActivityIndicator size="small" color={theme.clay} />
            ) : gps ? (
              <RefreshIcon size={16} color={theme.ink} />
            ) : (
              <LocationIcon size={16} color={theme.ink} />
            )}
            <Text style={[styles.smBtnText, { color: theme.ink }]}>
              {fetchingGps ? 'Fetching location…' : gps ? 'Refresh location' : 'Use my location'}
            </Text>
          </TouchableOpacity>
          {gps ? (
            <TouchableOpacity onPress={handleOpenMaps} style={styles.mapLinkBtn}>
              <Text style={[styles.mapLinkText, { color: theme.clayDark }]}>Open in Maps</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Notes */}
        <Text style={[styles.label, { color: theme.mute }]}>Notes</Text>
        <TextInput
          style={[
            styles.input,
            styles.textArea,
            {
              backgroundColor: theme.bg,
              color: theme.ink,
              borderColor: theme.line,
            },
          ]}
          placeholder="Pole condition, visibility, obstructions…"
          placeholderTextColor={theme.mute}
          multiline
          numberOfLines={3}
          value={notes}
          onChangeText={setNotes}
        />
      </View>

      {/* Sign Details Header */}
      <View style={styles.rowBetween}>
        <Text style={[styles.secTitle, { color: theme.ink }]}>Sign details</Text>
        <TouchableOpacity style={[styles.fab, { backgroundColor: theme.clay }]} onPress={addSign}>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Signs Cards List */}
      {signs.map((sign, sIdx) => {
        const rulesForType = getRulesForSignType(sign.type);

        return (
          <View
            key={sIdx}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}
          >
            <View style={styles.rowBetween}>
              <Text style={[styles.signTitle, { color: theme.ink }]}>Sign {sIdx + 1}</Text>
              <TouchableOpacity onPress={() => removeSign(sIdx)} style={styles.xBtn}>
                <Text style={[styles.xBtnText, { color: theme.clayDark }]}>✕ Remove</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { color: theme.mute }]}>Sign type</Text>
            <TouchableOpacity
              style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
              onPress={() =>
                openPicker(`Sign ${sIdx + 1} type`, STYPES, sign.type, val =>
                  updateSignType(sIdx, val)
                )
              }
            >
              <Text style={[styles.pickerValue, { color: sign.type ? theme.ink : theme.mute }]}>
                {sign.type || 'Select sign type'}
              </Text>
              <ChevronDownIcon size={16} color={theme.mute} />
            </TouchableOpacity>

            {/* Conditions within this Sign */}
            {sign.conds.map((cond, cIdx) => (
              <View
                key={cIdx}
                style={[
                  styles.condBlock,
                  { borderTopColor: theme.line },
                  cIdx > 0 && styles.condBlockBorderTop,
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.condLabel, { color: theme.ink }]}>
                    Condition {cIdx + 1}
                  </Text>
                  {sign.conds.length > 1 && (
                    <TouchableOpacity onPress={() => removeCondition(sIdx, cIdx)}>
                      <Text style={[styles.xBtnText, { color: theme.clayDark }]}>
                        ✕ Remove
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Restriction Selector */}
                <Text style={[styles.label, { color: theme.mute }]}>Restriction</Text>
                <TouchableOpacity
                  style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
                  onPress={() =>
                    openPicker('Restriction', rulesForType, cond.rule, val =>
                      updateCondition(sIdx, cIdx, 'rule', val)
                    )
                  }
                >
                  <Text style={[styles.pickerValue, { color: cond.rule ? theme.ink : theme.mute }]}>
                    {cond.rule || 'Select restriction'}
                  </Text>
                  <ChevronDownIcon size={16} color={theme.mute} />
                </TouchableOpacity>

                {/* Speed selector if Speed Limit */}
                {cond.rule === 'Speed Limit' && (
                  <View style={styles.marginTop8}>
                    <Text style={[styles.label, { color: theme.mute }]}>Speed (km/h)</Text>
                    <TouchableOpacity
                      style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
                      onPress={() =>
                        openPicker('Speed (km/h)', SPEEDS, cond.speed || '', val =>
                          updateCondition(sIdx, cIdx, 'speed', val)
                        )
                      }
                    >
                      <Text style={[styles.pickerValue, { color: cond.speed ? theme.ink : theme.mute }]}>
                        {cond.speed ? `${cond.speed} km/h` : 'Select speed'}
                      </Text>
                      <ChevronDownIcon size={16} color={theme.mute} />
                    </TouchableOpacity>
                  </View>
                )}

                {/* Custom restriction text if Custom */}
                {cond.rule === 'Custom' && (
                  <View style={styles.marginTop8}>
                    <Text style={[styles.label, { color: theme.mute }]}>Custom restriction</Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: theme.bg,
                          color: theme.ink,
                          borderColor: theme.line,
                        },
                      ]}
                      placeholder="Type the sign wording"
                      placeholderTextColor={theme.mute}
                      value={cond.custom}
                      onChangeText={val => updateCondition(sIdx, cIdx, 'custom', val)}
                    />
                  </View>
                )}

                {/* Arrow Selector */}
                <Text style={[styles.label, { color: theme.mute }]}>Arrow</Text>
                <TouchableOpacity
                  style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
                  onPress={() =>
                    openPicker(
                      'Arrow',
                      ARROW_OPTIONS.map(a => a.label),
                      ARROW_OPTIONS.find(a => a.value === cond.arrow)?.label || 'No arrow',
                      label => {
                        const match = ARROW_OPTIONS.find(a => a.label === label);
                        updateCondition(sIdx, cIdx, 'arrow', match ? match.value : '');
                      }
                    )
                  }
                >
                  {(() => {
                    const arrowLabel = ARROW_OPTIONS.find(a => a.value === cond.arrow)?.label || 'No arrow';
                    const parsed = parseArrowOptionLabel(arrowLabel);
                    if (parsed) {
                      return (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                          <ArrowDirectionIcon direction={parsed.direction} color={theme.ink} size={20} />
                          <Text style={[styles.pickerValue, { color: theme.ink }]}>{parsed.text}</Text>
                        </View>
                      );
                    }
                    return (
                      <Text style={[styles.pickerValue, { color: theme.ink }]}>
                        {arrowLabel}
                      </Text>
                    );
                  })()}
                  <ChevronDownIcon size={16} color={theme.mute} />
                </TouchableOpacity>

                {/* Days Selector */}
                <Text style={[styles.label, { color: theme.mute }]}>Days</Text>
                <TouchableOpacity
                  style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
                  onPress={() =>
                    openPicker('Days', DAYS, cond.day, val =>
                      updateCondition(sIdx, cIdx, 'day', val)
                    )
                  }
                >
                  <Text style={[styles.pickerValue, { color: cond.day ? theme.ink : theme.mute }]}>
                    {cond.day || '(blank)'}
                  </Text>
                  <ChevronDownIcon size={16} color={theme.mute} />
                </TouchableOpacity>

                {/* Custom days input if 'Custom' */}
                {cond.day === 'Custom' && (
                  <TextInput
                    style={[
                      styles.input,
                      styles.marginTop8,
                      {
                        backgroundColor: theme.bg,
                        color: theme.ink,
                        borderColor: theme.line,
                      },
                    ]}
                    placeholder="Type days / conditions"
                    placeholderTextColor={theme.mute}
                    value={cond.dayText}
                    onChangeText={val => updateCondition(sIdx, cIdx, 'dayText', val)}
                  />
                )}

                {/* Day Chips if 'Select days' */}
                {cond.day === 'Select days' && (
                  <View style={styles.chipsRow}>
                    {WEEKDAYS.map(d => {
                      const isSelected = (cond.days || []).includes(d);
                      return (
                        <TouchableOpacity
                          key={d}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: isSelected ? theme.clay : theme.bg,
                              borderColor: isSelected ? theme.clay : theme.line,
                            },
                          ]}
                          onPress={() => toggleDayChip(sIdx, cIdx, d)}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              isSelected
                                ? styles.chipTextSelected
                                : [styles.chipTextUnselected, { color: theme.ink }],
                            ]}
                          >
                            {d}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Time Selector */}
                <Text style={[styles.label, { color: theme.mute }]}>Time</Text>
                <TouchableOpacity
                  style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
                  onPress={() =>
                    openPicker('Time', TIMES, cond.time, val =>
                      updateCondition(sIdx, cIdx, 'time', val)
                    )
                  }
                >
                  <Text style={[styles.pickerValue, { color: cond.time ? theme.ink : theme.mute }]}>
                    {cond.time || '(blank)'}
                  </Text>
                  <ChevronDownIcon size={16} color={theme.mute} />
                </TouchableOpacity>

                {/* Custom text input if 'Custom text' */}
                {cond.time === 'Custom text' && (
                  <TextInput
                    style={[
                      styles.input,
                      styles.marginTop8,
                      {
                        backgroundColor: theme.bg,
                        color: theme.ink,
                        borderColor: theme.line,
                      },
                    ]}
                    placeholder="Type the time wording"
                    placeholderTextColor={theme.mute}
                    value={cond.timeText}
                    onChangeText={val => updateCondition(sIdx, cIdx, 'timeText', val)}
                  />
                )}

                {/* Start & End time inputs if 'Custom' */}
                {cond.time === 'Custom' && (
                  <View style={[styles.two, styles.marginTop8]}>
                    <View style={styles.col}>
                      <Text style={[styles.label, { color: theme.mute }]}>Start time</Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.bg,
                            color: theme.ink,
                            borderColor: theme.line,
                          },
                        ]}
                        placeholder="08:00"
                        placeholderTextColor={theme.mute}
                        value={cond.start}
                        onChangeText={val => updateCondition(sIdx, cIdx, 'start', val)}
                      />
                    </View>
                    <View style={styles.col}>
                      <Text style={[styles.label, { color: theme.mute }]}>Finish time</Text>
                      <TextInput
                        style={[
                          styles.input,
                          {
                            backgroundColor: theme.bg,
                            color: theme.ink,
                            borderColor: theme.line,
                          },
                        ]}
                        placeholder="18:00"
                        placeholderTextColor={theme.mute}
                        value={cond.end}
                        onChangeText={val => updateCondition(sIdx, cIdx, 'end', val)}
                      />
                    </View>
                  </View>
                )}
              </View>
            ))}

            <TouchableOpacity
              style={[styles.btnOutline, { borderColor: theme.line }]}
              onPress={() => addCondition(sIdx)}
            >
              <Text style={[styles.btnOutlineText, { color: theme.ink }]}>
                + Add another condition
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {/* Sign Preview Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
        <Text style={[styles.cardTitle, { color: theme.ink }]}>Sign preview</Text>
        {signs.length === 0 ? (
          <Text style={[styles.hint, { color: theme.mute }]}>Add a sign to see its preview.</Text>
        ) : (
          <>
            {signs.map((s, sIdx) => (
              <View key={sIdx} style={styles.marginTop12}>
                <Text style={[styles.previewGroupLabel, { color: theme.mute }]}>
                  Sign {sIdx + 1}{s.type ? `: ${s.type}` : ''}
                </Text>
                <View style={styles.platesGrid}>
                  {s.conds.map((c, cIdx) => (
                    <SignPlate
                      key={cIdx}
                      condition={c}
                      scale={s.conds.length >= 3 ? 0.72 : 1}
                    />
                  ))}
                </View>
              </View>
            ))}
            <Text style={[styles.hint, { color: theme.mute }]}>
              Indicative preview only. Verify against the current Department of Transport and
              Planning standard (AS 1742.11) before manufacture.
            </Text>
          </>
        )}
      </View>

      {/* Photos Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: theme.ink }]}>Photos</Text>
          <Text style={[styles.photoCounter, { color: theme.mute }]}>
            {photos.length} / 5
          </Text>
        </View>

        <View style={styles.photoGrid}>
          {photos.map((uri, idx) => (
            <View
              key={idx}
              style={[styles.photoBox, { borderColor: theme.line, backgroundColor: theme.bg }]}
            >
              <Image source={{ uri }} style={styles.photoThumb} />
              <TouchableOpacity activeOpacity={0.85} onPress={() => setFullscreenPhoto(uri)} style={{ width: '100%', height: '100%' }}>
                <Image source={{ uri }} style={styles.photoThumb} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoRemoveBtn} onPress={() => removePhoto(idx)}>
                <Text style={styles.photoRemoveText}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}

          {photos.length < 5 && (
            <TouchableOpacity
              style={[styles.photoBox, styles.addPhotoBox, { borderColor: theme.line, backgroundColor: theme.bg }]}
              onPress={handleAddPhoto}
            >
              <Text style={[styles.cameraPlus, { color: theme.mute }]}>+</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Validation Error Banner */}
      {errorMsg ? (
        <Text style={[styles.errMsg, { color: theme.err }]}>{errorMsg}</Text>
      ) : null}

      {/* Submit Button */}
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: theme.clay }]}
        activeOpacity={0.85}
        onPress={handleSubmit}
        disabled={isSubmitting}
      >
        <Text style={[styles.btnText, { color: theme.on }]}>
          {isSubmitting ? 'Saving...' : editReport ? 'Update report' : 'Submit report'}
        </Text>
      </TouchableOpacity>

      </ScrollView>

      {/* Custom Picker Modal */}
      <CustomPickerModal
        visible={pickerConfig.visible}
        title={pickerConfig.title}
        options={pickerConfig.options}
        selectedValue={pickerConfig.selectedValue}
        emptyMessage={pickerConfig.emptyMessage}
        theme={theme}
        onSelect={pickerConfig.onSelect}
        onClose={() => setPickerConfig(prev => ({ ...prev, visible: false }))}
      />

      <ImageViewerModal
        uri={fullscreenPhoto}
        onClose={() => setFullscreenPhoto(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 48,
    maxWidth: 430,
    alignSelf: 'center',
    width: '100%',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    marginBottom: 10,
  },
  title: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 20,
    fontWeight: '600',
    flex: 1,
  },
  ico: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icoText: {
    fontSize: 18,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginVertical: 8,
  },
  cardTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 18,
    fontWeight: 'bold',
  },
  label: {
    fontSize: 13,
    color: '#6b6a63',
    marginTop: 12,
    marginBottom: 4,
  },
  input: {
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 15,
  },
  textArea: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
  pickerBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  pickerValue: {
    fontSize: 15,
    flex: 1,
  },
  arrowDown: {
    fontSize: 10,
    marginLeft: 6,
  },
  two: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 12,
  },
  smBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  smBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  mapLinkBtn: {
    padding: 4,
  },
  mapLinkText: {
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  secTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  fab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 26,
    lineHeight: 28,
    fontWeight: 'bold',
  },
  signTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  xBtn: {
    padding: 4,
  },
  xBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  condBlock: {
    marginTop: 10,
    paddingTop: 8,
  },
  condBlockBorderTop: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  condLabel: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  chipTextUnselected: {},
  marginTop8: {
    marginTop: 8,
  },
  marginTop12: {
    marginTop: 12,
  },
  btnOutline: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutlineText: {
    fontSize: 14,
    fontWeight: '600',
  },
  previewGroupLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  platesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 6,
  },
  hint: {
    fontSize: 12,
    marginTop: 10,
    lineHeight: 17,
  },
  photoCounter: {
    fontSize: 14,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  photoBox: {
    width: 76,
    height: 76,
    borderRadius: 12,
    borderWidth: 1,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  addPhotoBox: {
    borderStyle: 'solid',
  },
  cameraPlus: {
    fontSize: 28,
    lineHeight: 30,
  },
  errMsg: {
    fontSize: 13,
    marginTop: 10,
  },
  btn: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
