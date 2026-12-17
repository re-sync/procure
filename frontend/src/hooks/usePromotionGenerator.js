import { useState, useEffect } from 'react';
import apiClient from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function usePromotionGenerator({ isOpen, initialProductId }) {
  const { seller } = useAuth();
  const storeId = seller?.store?.id;

  const [productId, setProductId] = useState(initialProductId || '');
  const [channel, setChannel] = useState('WHATSAPP_STATUS');
  // Gaya bahasa; nilainya harus sama dengan STYLES di ai-service/app/promo.py
  const [style, setStyle] = useState('santai');
  const [customNote, setCustomNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatedText, setGeneratedText] = useState('');
  const [source, setSource] = useState(null);
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);
      const res = await apiClient.get('/promotions');
      setHistory(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.warn('Gagal memuat riwayat promosi:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setProductId(initialProductId || '');
      setCopied(false);
      setErrorMessage(null);
      fetchHistory();
    }
  }, [isOpen, initialProductId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!storeId) {
      setErrorMessage('Informasi toko tidak ditemukan. Silakan login ulang.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setCopied(false);

    try {
      const payload = {
        store_id: storeId,
        product_id: productId || null,
        channel,
        style,
        custom_note: customNote.trim() || null,
      };
      const res = await apiClient.post('/promotions/generate', payload);
      setGeneratedText(res.data.generated_text || '');
      setSource(res.data.source || 'AI_MODEL');
      fetchHistory();
    } catch (err) {
      const detail =
        err.response?.data?.detail || 'Terjadi kesalahan saat memproses generator promosi AI.';
      setErrorMessage(detail);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedText) return;
    try {
      await navigator.clipboard.writeText(generatedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Gagal menyalin:', err);
    }
  };

  const handleUseHistoryItem = (item) => {
    setGeneratedText(item.generated_text);
    setChannel(item.channel);
    setSource(null);
    setShowHistory(false);
  };

  return {
    productId,
    setProductId,
    channel,
    setChannel,
    style,
    setStyle,
    customNote,
    setCustomNote,
    loading,
    generatedText,
    setGeneratedText,
    source,
    copied,
    errorMessage,
    history,
    loadingHistory,
    showHistory,
    setShowHistory,
    handleGenerate,
    handleCopy,
    handleUseHistoryItem,
  };
}
