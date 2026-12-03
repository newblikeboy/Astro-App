"""Export verified, lossless PDF sections with explicit conditional tones for the shared reading selector."""
from pathlib import Path
import gzip
import json
import re

ROOT = Path(__file__).resolve().parents[1]


def fingerprint(text):
    """Match the browser's FNV fingerprint over UTF-16 code units."""
    value = 2166136261
    raw = text.encode('utf-16-le')
    for start in range(0, len(raw), 2):
        value = ((value ^ int.from_bytes(raw[start:start+2], 'little')) * 16777619) & 0xffffffff
    return f'{value:08x}'


def main():
    """Verify section identities and preserve every source character while recording conditional section boundaries."""
    catalog = json.loads(gzip.decompress((ROOT/'internal/gurujitext/data/catalog.json.gz').read_bytes()))
    index = json.loads((ROOT/'web/src/data/guruji-topic-sections.json').read_text(encoding='utf-8'))
    records = {}
    for category, values in catalog.items():
        if category == 'sources':
            continue
        for key, articles in values.items():
            for article in articles:
                if category != 'भावफल' or not article.get('house'):
                    continue
                text = article['text']
                identity = f"{category}:{key}:{article['pages'][0]}:{article['pages'][1]}:{fingerprint(text)}"
                layout = index['records'][identity]
                assert layout['source'] == article['source'] and index['source_hashes'][article['source']] == catalog['sources'][article['source']]['sha256']
                raw = text.encode('utf-16-le')
                tone = 'context'
                requirement = ''
                start = 0
                parts = []
                for end, kind, _ in layout['parts']:
                    content = raw[start*2:end*2].decode('utf-16-le')
                    compact = ' '.join(content.split()).lstrip('• *#')
                    if re.match(r'^(?:अशुभ|संभावित चुनौत|चुनौती|नकारात्मक|लेकिन|परंतु|परन्तु|कमजोर|पीड़ित|यदि.{0,35}(?:कमजोर|पीड़ित))', compact):
                        tone = 'attention'
                        requirement = ''
                    elif re.match(r'^(?:शुभ|सकारात्मक|मजबूत|बलवान|यदि.{0,35}(?:मजबूत|बलवान))', compact):
                        tone = 'supportive'
                        requirement = ''
                    elif kind == 'title' or re.match(r'^(?:जीवन पर प्रभाव|विशेष विचार|निष्कर्ष|व्यवहारिक सीख|ध्यान दें|सावधानी:|स्वास्थ्य:|करियर:|पिता और|वैवाहिक जीवन:)', compact):
                        tone = 'context'
                        requirement = ''
                    if re.search(r'बलवान|मजबूत|शक्तिशाली', compact):
                        requirement = 'strong'
                    if re.search(r'कमजोर|कमज़ोर|दुर्बल', compact):
                        requirement = 'weak'
                    if re.search(r'पीड़ित|पीडित', compact):
                        requirement = 'afflicted'
                    if re.search(r'^(?:यदि|अगर|जब)|^[^:]{0,45}:\s*(?:यदि|अगर|जब)', compact):
                        if not requirement or re.search(r'दृष्टि|युति|नवांश|दशमांश|दशा|नीचभंग', compact.split('तो')[0]):
                            requirement = 'review'
                    parts.append([start, end, kind, tone, requirement])
                    start = end
                assert start*2 == len(raw)
                records[identity] = {'source':article['source'],'sha256':catalog['sources'][article['source']]['sha256'],'parts':parts}
    assert len(records) == 108
    (ROOT/'internal/platform/data/guruji-reading-sections.json').write_text(json.dumps(records, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    print(json.dumps({'passages':len(records),'word_changes':0}))


if __name__ == '__main__':
    main()
