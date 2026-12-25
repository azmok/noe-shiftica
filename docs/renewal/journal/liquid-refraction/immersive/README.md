# Liquid Refraction · Immersive / C
026 → 027　｜　4.50 s　｜　24 keys　｜　2026-12-21 · GPT

[4.5秒のコマ送り動画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-immersive.mp4)　·　[大判一覧](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-board.jpg)　·　[秒数 JSON](gpt-timeline.json)　·　[実装指示と検証](gpt-implementation.md)

![01から24まで、左から右、上から下へ](https://raw.githubusercontent.com/azmok/noe-shiftica/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-board.jpg)

動画は24枚の静止画を指定時刻に切り替える無音の絵コンテ。60 fps / 270フレーム、時刻は最寄りのフレームに丸めた。03〜07 は水滴の拡大図。画角・文字位置の差は本番で再現しない。旧10枚を参照し、追加14枚は原画から時刻帯を外しPNGに分割。新しい通し番号と元ファイル名が異なるので下表を使う。

|コマ|開始|参照|
|---|---:|---|
|[01](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-01.png)|0.00 s|初版 01|
|[02](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-02.png)|0.35 s|初版 02|
|[03](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-03.png)|0.55 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-01.png) 上から1段目|
|[04](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-04.png)|0.75 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-01.png) 上から2段目|
|[05](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-05.png)|0.95 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-01.png) 上から3段目|
|[06](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-06.png)|1.15 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-01.png) 上から4段目|
|[07](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-07.png)|1.35 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-01.png) 上から5段目|
|[08](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-03.png)|1.50 s|初版 03|
|[09](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-09.png)|1.68 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-02.png) 上から1段目|
|[10](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-10.png)|1.87 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-02.png) 上から2段目|
|[11](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-04.png)|2.00 s|初版 04|
|[12](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-12.png)|2.14 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-02.png) 上から3段目|
|[13](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-05.png)|2.30 s|初版 05|
|[14](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-14.png)|2.49 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-03.png) 上から1段目|
|[15](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-06.png)|2.68 s|初版 06|
|[16](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-16.png)|2.88 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-03.png) 上から2段目|
|[17](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-17.png)|3.07 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-03.png) 上から3段目|
|[18](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-07.png)|3.21 s|初版 07|
|[19](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-19.png)|3.37 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-04.png) 上から1段目|
|[20](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-08.png)|3.56 s|初版 08|
|[21](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-21.png)|3.79 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-04.png) 上から2段目|
|[22](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-09.png)|4.00 s|初版 09|
|[23](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/frames/gpt-23.png)|4.22 s|[原画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/immersive/gpt-sheet-04.png) 上から3段目|
|[24](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-10.png)|4.43 s|初版 10|

[初版の10枚と8秒動画](../README.md)
