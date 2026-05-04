import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { useAppLanguage } from '../context/AppLanguageContext';
import {
  TrustedContact,
  getTrustedContacts,
  saveTrustedContacts,
  SupportedAppLanguage,
} from '../services/storage';

function generateContactId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

interface TrustedCircleManagerProps {
  initialAdding?: boolean;
}

const COPY: Record<SupportedAppLanguage, any> = {
  english: {
    explanation: 'These are people SAFE can reach if you need help. They will never receive anything without your permission.',
    missingTitle: 'Missing info',
    missingBody: 'Please enter both name and phone number.',
    removeTitle: 'Remove contact',
    removeBody: 'Are you sure?',
    cancel: 'Cancel',
    remove: 'Remove',
    testTitle: 'Test message preview',
    testBody: (name: string, message: string) => `This is exactly what ${name} would receive:\n\n"${message}"`,
    test: 'Test',
    add: (count: number) => `Add trusted contact (${count}/2)`,
    namePlaceholder: 'Name',
    phonePlaceholder: 'Phone (e.g. +212...)',
    save: 'Save',
  },
  french: {
    explanation: "Voici les personnes que SAFE peut contacter si tu as besoin d'aide. Rien ne sera envoye sans ta permission.",
    missingTitle: 'Informations manquantes',
    missingBody: 'Merci de remplir le nom et le numero.',
    removeTitle: 'Supprimer le contact',
    removeBody: 'Tu es sur ?',
    cancel: 'Annuler',
    remove: 'Supprimer',
    testTitle: 'Apercu du message',
    testBody: (name: string, message: string) => `Voici exactement ce que ${name} recevrait :\n\n"${message}"`,
    test: 'Test',
    add: (count: number) => `Ajouter un contact de confiance (${count}/2)`,
    namePlaceholder: 'Nom',
    phonePlaceholder: 'Telephone (ex. +212...)',
    save: 'Enregistrer',
  },
  darija: {
    explanation: 'These are people SAFE can reach if you need help. They will never receive anything without your permission.',
    missingTitle: 'Missing info',
    missingBody: 'Please enter both name and phone number.',
    removeTitle: 'Remove contact',
    removeBody: 'Are you sure?',
    cancel: 'Cancel',
    remove: 'Remove',
    testTitle: 'Test Message Preview',
    testBody: (name: string, message: string) => `This is exactly what ${name} would receive:\n\n"${message}"`,
    test: 'Test',
    add: (count: number) => `Add trusted contact (${count}/2)`,
    namePlaceholder: 'Name',
    phonePlaceholder: 'Phone (e.g. +212...)',
    save: 'Save',
  },
};

export default function TrustedCircleManager({ initialAdding = false }: TrustedCircleManagerProps) {
  const { preferredLanguage } = useAppLanguage();
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const copy = COPY[preferredLanguage] ?? COPY.darija;

  useEffect(() => {
    getTrustedContacts().then(setContacts);
  }, []);

  useEffect(() => {
    if (initialAdding) {
      setAdding(true);
    }
  }, [initialAdding]);

  const handleAdd = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      Alert.alert(copy.missingTitle, copy.missingBody);
      return;
    }
    const contact: TrustedContact = {
      id: generateContactId(),
      name: newName.trim(),
      phone: newPhone.trim(),
    };
    const updated = [...contacts, contact].slice(0, 2);
    await saveTrustedContacts(updated);
    setContacts(updated);
    setNewName('');
    setNewPhone('');
    setAdding(false);
  };

  const handleRemove = (id: string) => {
    Alert.alert(copy.removeTitle, copy.removeBody, [
      { text: copy.cancel, style: 'cancel' },
      {
        text: copy.remove,
        style: 'destructive',
        onPress: async () => {
          const updated = contacts.filter((c) => c.id !== id);
          await saveTrustedContacts(updated);
          setContacts(updated);
        },
      },
    ]);
  };

  const handleTestMessage = (contact: TrustedContact) => {
    const message = `Salam, sahbek/sahbtek ${contact.name} needs someone right now. Just reach out to them. That's all. 🤍`;
    Alert.alert(copy.testTitle, copy.testBody(contact.name, message), [{ text: 'OK' }]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.explanation}>
        {copy.explanation}
      </Text>

      {contacts.map((contact) => (
        <View key={contact.id} style={styles.contactCard}>
          <View style={styles.contactInfo}>
            <Ionicons name="person-circle" size={36} color={COLORS.primary} />
            <View>
              <Text style={styles.contactName}>{contact.name}</Text>
              <Text style={styles.contactPhone}>{contact.phone}</Text>
            </View>
          </View>
          <View style={styles.contactActions}>
            <TouchableOpacity
              style={styles.testButton}
              onPress={() => handleTestMessage(contact)}
            >
              <Text style={styles.testText}>{copy.test}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleRemove(contact.id)}>
              <Ionicons name="close-circle" size={24} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        </View>
      ))}

      {contacts.length < 2 && !adding && (
        <TouchableOpacity style={styles.addButton} onPress={() => setAdding(true)}>
          <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
          <Text style={styles.addText}>
            {copy.add(contacts.length)}
          </Text>
        </TouchableOpacity>
      )}

      {adding && (
        <View style={styles.addForm}>
          <TextInput
            style={styles.input}
            placeholder={copy.namePlaceholder}
            placeholderTextColor={COLORS.textMuted}
            value={newName}
            onChangeText={setNewName}
          />
          <TextInput
            style={styles.input}
            placeholder={copy.phonePlaceholder}
            placeholderTextColor={COLORS.textMuted}
            value={newPhone}
            onChangeText={setNewPhone}
            keyboardType="phone-pad"
          />
          <View style={styles.formButtons}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => {
                setAdding(false);
                setNewName('');
                setNewPhone('');
              }}
            >
              <Text style={styles.cancelText}>{copy.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleAdd}>
              <Text style={styles.saveText}>{copy.save}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

export async function triggerTrustedCircleAlert(userName?: string): Promise<boolean> {
  const contacts = await getTrustedContacts();
  if (contacts.length === 0) return false;

  return new Promise((resolve) => {
    Alert.alert(
      'Wash bghiti n3ayyet l shi had t9a fik?',
      'Do you want me to reach out to someone you trust?',
      [
        { text: 'No / La', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Yes / Ah',
          onPress: () => {
            const contact = contacts[0];
            const message = encodeURIComponent(
              `Salam, sahbek/sahbtek ${userName || 'your friend'} needs someone right now. Just reach out to them. That's all. 🤍`
            );
            const whatsappUrl = `whatsapp://send?phone=${contact.phone.replace(/[^0-9+]/g, '')}&text=${message}`;
            Linking.openURL(whatsappUrl).catch(() => {
              // Fallback to SMS
              Linking.openURL(`sms:${contact.phone}?body=${message}`);
            });
            resolve(true);
          },
        },
      ]
    );
  });
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  explanation: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    lineHeight: 18,
    marginBottom: 4,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: SIZES.radiusSm,
  },
  contactInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  contactName: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
  contactPhone: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  contactActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  testButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceLight,
  },
  testText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.sm,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: SIZES.radiusSm,
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
    borderStyle: 'dashed',
  },
  addText: {
    color: COLORS.primary,
    fontSize: SIZES.md,
  },
  addForm: {
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.radiusSm,
    padding: 16,
    gap: 10,
  },
  input: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: SIZES.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  formButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cancelText: {
    color: COLORS.textMuted,
    fontSize: SIZES.md,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.primaryDark,
  },
  saveText: {
    color: COLORS.text,
    fontSize: SIZES.md,
    fontWeight: '600',
  },
});
