"""Route verified birth-factor paragraphs to their subject without changing source words."""
from pathlib import Path
import gzip
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
TOPICS = {'general': 1, 'personality': 2, 'education': 4, 'career': 8,
          'finance': 16, 'relationships': 32, 'family': 64, 'wellbeing': 128}
VOCABULARY = {
    'personality': r'स्वभाव|व्यक्तित्व|गुण|ताकत|कमजोर|कमज़ोर|आत्म|सोच|व्यवहार|भावना|मन(?:\s|,|$)|इच्छा|क्रोध|अहंकार|नेतृत्व|जिज्ञासु|बोलना|बोलने|सबसे बड़ी शक्ति|सबसे बड़ा रहस्य',
    'education': r'शिक्षा|पढ़ाई|पढाई|अध्ययन|विद्या|बुद्धि|ज्ञान|सीखने|कौशल',
    'career': r'करियर|व्यवसाय|नौकरी|रोजगार|रोज़गार|कार्यक्षेत्र|कर्मक्षेत्र|पेशा|व्यापार',
    'finance': r'धन|आर्थिक|पैसा|पैसे|संपत्ति|सम्पत्ति|भूमि(?!का)|जमीन|कमाई|आय(?:\s|,|$)|कर्ज|ऋण|बचत',
    'relationships': r'प्रेम|विवाह|वैवाहिक|दांपत्य|दाम्पत्य|रिश्त|साझेदारी|दोस्ती|मित्रता|जीवनसाथी',
    'family': r'परिवार|पारिवारिक|संतान|भाई|बहन|माता|पिता|बचपन|पूर्वज|वंश|घर(?:\s|,|$)',
    'wellbeing': r'स्वास्थ्य|रोग|बीमारी|शरीर|शारीरिक|सेहत|आराम',
}


def fingerprint(text):
    """Match the server's source identity over UTF-16 code units."""
    value = 2166136261
    raw = text.encode('utf-16-le')
    for start in range(0, len(raw), 2):
        value = ((value ^ int.from_bytes(raw[start:start+2], 'little')) * 16777619) & 0xffffffff
    return f'{value:08x}'


def heading_scope(text, key):
    """Map an original subject heading while excluding summaries, remedies and unsupported time/pada sections."""
    text = text.replace(key, '')
    if re.search(r'निष्कर्ष|अंतिम संदेश|जीवन संदेश|जीवन-संदेश|उपाय|रत्न|मंत्र|भाग्योदय|शुभ|अशुभ|चार पाद|पादों|शास्त्रीय श्लोक', text):
        return 0
    return sum(TOPICS[topic] for topic, pattern in VOCABULARY.items() if re.search(pattern, text))


def main():
    """Export all 75 birth articles as lossless ranges with one General introduction and subject-specific sections."""
    raw_catalog = gzip.decompress((ROOT/'internal/gurujitext/data/catalog.json.gz').read_bytes())
    catalog = json.loads(raw_catalog)
    index = json.loads((ROOT/'web/src/data/guruji-topic-sections.json').read_text(encoding='utf-8'))
    records = {}
    coverage = []
    for category, values in catalog.items():
        if category == 'sources':
            continue
        for key, articles in values.items():
            for article in articles:
                if article['source'] not in (1, 2, 3, 4):
                    continue
                text = article['text']
                raw = text.encode('utf-16-le')
                identity = f"{category}:{key}:{article['pages'][0]}:{article['pages'][1]}:{fingerprint(text)}"
                layout = index['records'][identity]
                source = catalog['sources'][article['source']]
                assert layout['source'] == article['source'] and index['source_hashes'][article['source']] == source['sha256']
                assert layout['length'] * 2 == len(raw)
                start = 0
                scope = 0
                introduction = False
                parts = []
                for end, kind, _ in layout['parts']:
                    content = raw[start*2:end*2].decode('utf-16-le')
                    compact = ' '.join(content.split()).lstrip('#* ')
                    numbered = len(compact) < 120 and re.match(r'^\d+[.)]\s*[^।]+$', compact)
                    if kind != 'title' and (kind in ('heading', 'subheading', 'subtitle') or numbered):
                        kind = 'heading'
                        scope = heading_scope(compact, key)
                    mask = scope
                    if kind in ('title', 'space', 'divider'):
                        mask = 0
                    elif not introduction and kind == 'paragraph' and len(compact) >= 100:
                        mask = TOPICS['general']
                        introduction = True
                    parts.append([start, end, kind, mask])
                    start = end
                assert introduction and start * 2 == len(raw)
                assert ''.join(raw[a*2:b*2].decode('utf-16-le') for a,b,_,_ in parts) == text
                records[identity] = {'source':article['source'], 'sha256':source['sha256'], 'length':start, 'parts':parts}
                coverage.append({'category':category, 'key':key, 'pages':article['pages'],
                                 'general_paragraphs':sum(bool(mask & 1) for _,_,_,mask in parts),
                                 'topics':[topic for topic,bit in TOPICS.items() if any(mask & bit for _,_,_,mask in parts)],
                                 'exact_reconstruction':True})
    assert len(records) == 75
    (ROOT/'internal/platform/data/guruji-birth-reading-sections.json').write_text(json.dumps(records, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    (ROOT/'references/guruji/2026-12-03/birth-reading-validation.json').write_text(json.dumps({'catalog_sha256':hashlib.sha256(raw_catalog).hexdigest(), 'articles':75, 'word_changes':0, 'records':coverage}, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({'articles':len(records), 'word_changes':0, 'general_paragraphs':75}))


if __name__ == '__main__':
    main()
