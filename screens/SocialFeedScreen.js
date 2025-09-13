// screens/SocialFeedScreen.js
import axios from 'axios';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, StyleSheet, Text, TouchableOpacity, View, Modal, Image, ScrollView } from 'react-native';
import { WebView } from 'react-native-webview';

const NEWS_API_KEY = 'a70f40185f194b1fb142d51f51240178'; // Replace with your own key if needed
const KEYWORDS = 'tsunami OR cyclone OR "storm surge" OR "coastal flooding" OR hurricane OR typhoon';

export default function SocialFeedScreen() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [readerArticle, setReaderArticle] = useState(null);
  const [readerVisible, setReaderVisible] = useState(false);
  const [extractedArticle, setExtractedArticle] = useState(null);
  const [extracting, setExtracting] = useState(false);

  useEffect(() => {
    const fetchNews = async () => {
      setLoading(true);
      try {
        const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(KEYWORDS)}&language=en&sortBy=publishedAt&pageSize=50&apiKey=${NEWS_API_KEY}`;
        const res = await axios.get(url);
        setArticles(res.data.articles || []);
      } catch (e) {
        setArticles([]);
      }
      setLoading(false);
    };
    fetchNews();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Social Media & News</Text>
      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={articles}
          keyExtractor={item => item.url}
          renderItem={({ item }) => (
            <View style={styles.article}>
              <View style={styles.header}>
                <Text style={styles.source}>{item.source?.name}</Text>
                <Text style={styles.time}>{new Date(item.publishedAt).toLocaleString()}</Text>
              </View>
              <Text style={styles.headline}>{item.title}</Text>
              {item.urlToImage ? <Image source={{ uri: item.urlToImage }} style={styles.thumb} /> : null}
              <Text numberOfLines={3} style={{ color: '#334155', marginTop: 6 }}>{item.description || item.content || ''}</Text>
              <View style={{ flexDirection: 'row', marginTop: 8 }}> 
                <TouchableOpacity onPress={() => { setReaderArticle(item); setReaderVisible(true); }} style={styles.readBtn}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Read In App</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => Linking.openURL(item.url)} style={[styles.readBtn, { backgroundColor: '#e2e8f0', marginLeft: 8 }]}> 
                  <Text style={{ color: '#0f172a', fontWeight: '700' }}>Open Source</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No recent news updates found.</Text>}
        />
      )}

      {/* In-app reader modal */}
      <Modal visible={readerVisible} animationType="slide" onRequestClose={() => { setReaderVisible(false); setExtractedArticle(null); setExtracting(false); }}>
        <View style={{ flex: 1, backgroundColor: '#fff' }}>
          <View style={{ height: 56, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}>
            <TouchableOpacity onPress={() => { setReaderVisible(false); setExtractedArticle(null); setExtracting(false); }} style={{ position: 'absolute', left: 12 }}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>Close</Text>
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{readerArticle?.source?.name || 'Article'}</Text>
          </View>
          {readerArticle ? (
            <View style={{ flex: 1 }}>
              {extracting && (
                <View style={{ padding: 12 }}>
                  <Text style={{ fontWeight: '700' }}>Preparing article...</Text>
                </View>
              )}
              {/* Hidden WebView to extract article using Readability and postMessage the result */}
              {!extractedArticle && (
                <WebView
                  source={{ uri: readerArticle.url }}
                  style={{ height: 0, width: 0 }}
                  originWhitelist={["*"]}
                  javaScriptEnabled={true}
                  injectedJavaScript={`(function(){
                    function runReadability(){
                      try{
                        var s=document.createElement('script');
                        s.src='https://unpkg.com/@mozilla/readability@0.4.4/Readability.js';
                        s.onload=function(){
                          try{
                            var article=new Readability(document).parse();
                            window.ReactNativeWebView.postMessage(JSON.stringify({ok:true, article: article}));
                          }catch(e){
                            window.ReactNativeWebView.postMessage(JSON.stringify({ok:false, error: e.message}));
                          }
                        };
                        document.documentElement.appendChild(s);
                        // fallback: if readability doesn't load, try after 1200ms
                        setTimeout(function(){
                          try{
                            if(window.Readability){
                              var art=new Readability(document).parse();
                              window.ReactNativeWebView.postMessage(JSON.stringify({ok:true, article: art}));
                            }
                          }catch(e){/* ignore */}
                        }, 1200);
                      }catch(e){
                        window.ReactNativeWebView.postMessage(JSON.stringify({ok:false, error: e.message}));
                      }
                    }
                    setTimeout(runReadability, 800);
                  })();`}
                  onMessage={(ev) => {
                    try{
                      const d = JSON.parse(ev.nativeEvent.data);
                      if(d.ok && d.article){
                        setExtractedArticle(d.article);
                        setExtracting(false);
                      } else {
                        setExtractedArticle(null);
                        setExtracting(false);
                      }
                    }catch(e){
                      setExtractedArticle(null);
                      setExtracting(false);
                    }
                  }}
                  onLoadStart={() => { setExtracting(true); }}
                />
              )}

              {/* Render cleaned article HTML in a WebView if extraction succeeded, else show preview + webview */}
              {extractedArticle ? (
                <WebView originWhitelist={["*"]} source={{ html: `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>body{font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial; padding:16; color:#0f172a;} img{max-width:100%;height:auto;border-radius:8px;} h1{color:#0f172a;} .meta{color:#475569;font-size:13px;margin-bottom:12px;}</style></head><body><h1>${(extractedArticle.title||'')}</h1><div class="meta">${(extractedArticle.byline||'')}</div>${extractedArticle.content||''}</body></html>` }} style={{ flex: 1 }} />
              ) : (
                <View style={{ flex: 1 }}>
                  <ScrollView style={{ padding: 12 }}>
                    {readerArticle.urlToImage ? <Image source={{ uri: readerArticle.urlToImage }} style={{ width: '100%', height: 200, borderRadius: 8, marginBottom: 12 }} /> : null}
                    <Text style={{ fontSize: 18, fontWeight: '700', marginBottom: 8 }}>{readerArticle.title}</Text>
                    <Text style={{ color: '#475569', marginBottom: 12 }}>{readerArticle.author ? `By ${readerArticle.author} • ` : ''}{new Date(readerArticle.publishedAt).toLocaleString()}</Text>
                    <Text style={{ color: '#0f172a', marginBottom: 12 }}>{readerArticle.content || readerArticle.description || ''}</Text>
                  </ScrollView>
                  <View style={{ height: 1, backgroundColor: '#e2e8f0' }} />
                  <View style={{ flex: 1 }}>
                    <WebView originWhitelist={["*"]} source={{ uri: readerArticle.url }} />
                  </View>
                </View>
              )}
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9', padding: 16 },
  title: { fontSize: 22, fontWeight: 'bold', marginBottom: 16 },
  article: { backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 12, elevation: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  source: { color: '#2563eb', fontWeight: 'bold' },
  time: { color: '#888', fontSize: 12 },
  headline: { fontSize: 15, fontWeight: 'bold', marginBottom: 4 },
  link: { color: '#1d4ed8', fontWeight: 'bold', marginTop: 2 },
  empty: { color: '#888', textAlign: 'center', marginTop: 24 },
});