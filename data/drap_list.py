"""DRAP product list with maximum retail prices (MRP), as supplied by the user on 2026-11-30.

Source: "Pharmaceutical Prices in Pakistan" dataset (Kaggle / Open Data Pakistan), which lists the
maximum retail prices set by the government in June 2021. Columns: reg_no | company | brand |
formulation | pack size | MRP (Rs). No licence is stated on the dataset. Prices are 2021 figures and may
have changed since; this is NOT the full DRAP register. Formulations cut short in the source end in "...".
Empty MRP = the source row had no price.
"""
SOURCE = 'DRAP maximum retail price list, June 2021 (Pharmaceutical Prices in Pakistan dataset)'
AS_OF = '2021-06'
SUPPLIED = '2026-11-30'

C = {
 'AGP': 'AGP Limited', 'JIN': 'Jinnah Pharmaceuticals (Pvt.) Ltd.', 'GETZ': 'Getz Pharma (Pvt.) Limited', 'MASS': 'Mass Pharma (Pvt.) Ltd.',
 'PFZ': 'Pfizer Pakistan Limited', 'SAN': 'Sanofi-aventis Pakistan Limited', 'ABT': 'Abbott Laboratories (Pakistan) Limited',
 'GEN': 'Genome Pharmaceuticals (Pvt.) Ltd.', 'ATCO': 'ATCO Laboratories Ltd.', 'WIM': 'Wimits Pharmaceuticals Pvt. Ltd',
 'WIL': 'Wilshire Laboratories (Pvt) Ltd.', 'GSK': 'GlaxoSmithKline Pakistan Ltd.', 'GSKC': 'GlaxoSmithKline Consumer Healthcare Pakistan Limited',
 'GNX': 'Genix Pharma (Private) Limited', 'GNT': 'Genetics Pharmaceuticals (Pvt.) Ltd.', 'SJG': 'S.J & G Fazul Ellahie (Pvt) Limited',
 'MCO': 'McOlson Research Laboratories (Pvt.) Ltd.', 'NOV': 'Novartis Pharma (Pakistan) Limited', 'BH': 'Barrett Hodgson Pakistan (Pvt) Ltd.',
 'MED': 'Mediate Pharmaceuticals (Pvt.) Ltd.', 'AMA': 'Amarant Pharmaceuticals Private Limited',
 'SER': 'Servier Research and Pharmaceuticals (Pakistan) (Pvt.) Ltd.', 'RB': 'Reckitt Benckiser Pakistan Limited',
 'PTEC': 'Pharmatec Pakistan (Pvt) Ltd.', 'ETH': 'Ethical Laboratories (Pvt) Ltd', 'FOZ': 'Fozan Pharmaceutical Industries (Pvt.) Ltd.',
 'GEO': 'Geofman Pharmaceuticals', 'GLO': 'Global Pharmaceuticals (Pvt.) Ltd.', 'SAMI': 'SAMI Pharmaceuticals (Pvt.) Limited',
 'EVO': 'Pharmevo (Pvt.) Ltd.', 'SCI': 'Scilife Pharma Private Limited', 'SAF': 'Saffron Pharmaceuticals (Pvt.) Ltd.',
 'SRL': 'The Searle Company Limited', 'SIV': 'Searl IV Solution (Pvt.) Ltd.', 'ICI': 'ICI Pakistan Limited', 'IQRA': 'Iqra Pharmaceuticals',
 'MAC': 'Macter International Limited', 'HQ': 'High-Q Pharmaceuticals', 'SHA': 'Shaigan Pharmaceuticals (Pvt.) Ltd.',
 'LEM': 'Le Mendoza Pharmaceutical (Pvt) Ltd.', 'FED': 'Fedro Pharmaceutical Lab (Pvt) Ltd.', 'EVL': 'Evolution Pharmaceuticals (Pvt.) Ltd.',
 'NOR': 'Nortech Pharmaceuticals', 'HOO': 'Hoover Pharmaceuticals (Pvt.) Ltd.', 'IND': 'Indus Pharma (Pvt.) Ltd.', 'OBS': 'OBS Pakistan (Pvt.) Ltd.',
 'HCP': 'Health Care Pharmaceuticals', 'TAB': 'Tabros Pharma (Pvt) Ltd.', 'NAB': 'Nabiqasim Industries (Pvt) Ltd.', 'DT': 'Derma Techno Pakistan',
 'PLAT': 'Platinum Pharmaceuticals Pvt. Ltd', 'ASIA': 'AsianContinental (Pvt.) Ltd.', 'KAN': 'Kanel Pharma', 'ARP': 'ARP (Pvt) Limited',
 'BAY': 'Bayer Pakistan (Pvt) Limited', 'BIO': 'Bio-Labs (Pvt) Ltd.', 'HUD': 'Hudson Pharma (Pvt.) Limited', 'GULF': 'Gulf Pharmaceuticals',
 'HIL': 'Hilton Pharma (Pvt) Ltd.', 'KAR': 'Karsons Pharmaceuticals', 'CCL': 'CCL Pharmaceutical Pvt. Ltd.',
 'HIM': 'Himont Pharmaceuticals (Pvt) Ltd.', 'GLZ': 'Glitz Pharma',
}

ROWS = r"""
55113|AGP|ABNIL Capsule 120MG|Orlistat|30's|1644.15
55113|AGP|ABNIL Capsule 120MG|Orlistat|20's|1131.22
42718|JIN|Diabnil 1mg Tablet|Glimepiride ...1mg|2x10's|141.11
42719|JIN|Diabnil 2mg Tablet|Glimepiride …2mg|2x10's|258.78
42720|JIN|Diabnil 3mg Tablet|Glimepiride …3mg|2x10's|423.32
42721|JIN|Diabnil 4mg Tablet|Glimepiride …4mg|2x10's|564.43
70732|GETZ|Amclav Drops 62.5mg/ml|Each reconstituted mL contains: Amoxicillin…50mg (as amoxicillin trihydrate) Clavulanic acid…12.5mg ...|20 ml|156.90
70732|GETZ|Amclav Drops 62.5mg/ml|Each reconstituted mL contains: Amoxicillin…50mg (as amoxicillin trihydrate) Clavulanic acid…12.5mg ...|10 ml|82.58
70730|GETZ|Amclav DS Suspension 312.50 mg/5ml|Each reconstituted 5mL contains: Amoxicillin… 250mg (as amoxicillin trihydrate) Clavulanic acid…62.5...|60 ml|150.01
70731|GETZ|Amclav Plus Suspension 457mg/5ml|Each reconstituted 5mL contains: Amoxicillin… 400mg (as amoxicillin trihydrate) Clavulanic acid…57mg...|70 ml|195.43
70731|GETZ|Amclav Plus Suspension 457mg/5ml|Each reconstituted 5mL contains: Amoxicillin… 400mg (as amoxicillin trihydrate) Clavulanic acid…57mg...|35 ml|103.22
70731|GETZ|Amclav Plus Suspension 457mg/5ml|Each reconstituted 5mL contains: Amoxicillin… 400mg (as amoxicillin trihydrate) Clavulanic acid…57mg...|140 ml|371.59
70729|GETZ|Amclav Suspension 156.25mg/5ml|Each reconstituted 5mL contains: Amoxicillin… 125mg (as amoxicillin trihydrate) Clavulanic acid…31.2...|90ml|144.90
70729|GETZ|Amclav Suspension 156.25mg/5ml|Each reconstituted 5mL contains: Amoxicillin… 125mg (as amoxicillin trihydrate) Clavulanic acid…31.2...|60 ml|96.34
70727|GETZ|Amclav Tablet 1gm|Each film-coated Tablet contains: Amoxicillin…875mg (as amoxicillin trihydrate) Clavulanic acid…125m...|6`s|245.32
70725|GETZ|Amclav Tablet 375mg|Each film-coated Tablet contains: Amoxicillin…250mg (as amoxicillin trihydrate) Clavulanic acid…125m...|6`s|112.85
70726|GETZ|Amclav Tablet 625mg|Each film-coated Tablet contains: Amoxicillin…500mg (as amoxicillin trihydrate) Clavulanic acid…125m...|6`s|165.15
20865|MASS|Amodip Tablet 10mg|Amlodipine Besylate|2x10|359.10
20865|MASS|Amodip Tablet 10mg|Amlodipine Besylate|3x10|538.21
21360|MASS|Amodip Tablet 2.5mg|Amlodipine Besylate|2x10|115.94
20864|MASS|Amodip Tablet 5mg|Amlodipine Besylate|2x10|183.59
20864|MASS|Amodip Tablet 5mg|Amlodipine Besylate|3x10|274.99
60302|MASS|Amodip Plus Tablet|Amlodipine 5mg + Hydrochlorothiazide 12.5mg|2x10|149.22
93539|MASS|Amodip V-Plus Tablet|10/160/12.5mg (Amlodipine, Valsartan, Hydrochlorothiazide|14's|185.97
93540|MASS|Amodip V-Plus Tablet|10/160/25mg (Amlodipine, Valsartan, Hydrochlorothiazide)|14's|188.03
94602|MASS|Amodip-V Plus Tablet|5/160/12.5mg (Amlodipine, Valsartan, Hydrochlorothiazide)|14's|171.50
76871|MASS|Amodip-V Tablet 10/160mg|(Amlodipine 10mg + Valsartan 160mg)|2x7|522.52
76870|MASS|Amodip-V Tablet 5/160mg|(Amlodipine 5mg + Valsartan 160mg)|2x7|445.30
76869|MASS|Amodip-V Tablet 5/80mg|(Amlodipine 5mg + Valsartan 80mg)|2x7|311.46
26130|MASS|Amorin Tablet 50mg|Azathioprine|10x10|1096.95
26130|MASS|Amorin Tablet 50mg|Azathioprine|1x10|120.49
76744|PFZ|Ansaid SR Capsule|Flurbiprofen …...200mg|30's|429.54
43093|SAN|Aprovel Tablet 150mg|Irbesartan….150mg|28's (2x14)|1741.91
43094|SAN|Aprovel Tablet 300mg|Irbesartan …300mg|28's (2x14)|3110.54
43095|SAN|Co-Aprovel Tablet 150/12.5mg|Irbesartan 150mg + Hydrochlorothiazide 12.5mg|28's (2x14)|1718.17
43096|SAN|Co-Aprovel Tablet 300/12.5mg|Irbesartan 300mg + Hydrochlorothiazide 12.5mg|28's (2x14)|3109.07
53883|SAN|Co-Aprovel Tablet 300/25mg|Irbesartan 300mg + Hydrochlorothiazide 25mg|28's (2x14)|3109.07
22352|ABT|ARINAC FORTE Tablet|Each Tablet contains: Ibuprofen…..400mg, Pseudoephedrine HCI……………..…60mg|10 X 10's|740.00
18387|ABT|ARINAC Tablet|Each Tablet contains: Ibuprofen...200mg, Pseudoephedrine HCI…30mg|10X10's|357.28
22353|ABT|ARINAC Suspension|Each 5ml contains: Ibuprofen B.P. 100mg, Pseudoephedrine HCl B.P 15mg|90ML|58.96
22353|ABT|ARINAC Suspension|Each 5ml contains: Ibuprofen B.P. 100mg, Pseudoephedrine HCl B.P 15mg|120ML|82.00
59406|GEN|Varinac Forte Tablet|Ibuprofen…………...…………………400mg Pseudoephedrine Hcl…………………60mg|10 x 10's|332.27
9276|ABT|ARTIFEN 50MG Tablet|Each enteric-coated Tablet contains: Diclofenac Sodium….50mg|10X10's|536.13
17278|ABT|ARTIFEN Injection|Each 3ml contains: Diclofenac sodium…..75 mg|5 X 3ml|192.76
53363|ATCO|ASCARD PLUS Tablet|Aspirin 81mg + Clopidogrel 75mg|10's|184.75
22322|ATCO|ASCARD 150 Tablet|Aspirin Crystalline Powder 150mg|30's|69.24
16601|ATCO|ASCARD 300 Tablet|Acetylsalicylic Acid 300mg|30's|78.49
16600|ATCO|ASCARD 75 Tablet|Acetylsalicylic Acid 75mg|30's|57.70
85782|WIM|Wascorel -S 75mg/75 Tablet (Clopidogrel + Aspirin)|Each film coated Tablet contains: Clopidogrel (as bisulfate)………………....75mg Aspirin……………………………………75mg|10's|196.74
6387|WIL|ASPIRIN Tablet|Aspirin 300mg|1000's|28.22
15027|GSK|Atarax Syrup 10mg|Hydroxyzine Dihydrochloride 10mg|110ml|32.17
7591|GSK|Atarax Tablet 10mg|Hydroxyzine Dihydrochloride 10mg|50's|47.03
83965|GSK|Atarax Tablet 25mg|Hydroxyzine Dihydrochloride 25mg|50's|94.06
11523|GSK|Augmentin IV 1.2g|Amoxycillin 1g; Clavulanic Acid 200mg|1's vial|249.63
10338|GSK|Augmentin IV 600mg|Amoxycillin 500mg; Clavulanic Acid 100mg|per vial|140.51
9264|GSK|Augmentin Syrup 156.25mg|Amoxycillin 125mg; Clavulanic Acid 31.25mg/5ml|75ml|130.50
9264|GSK|Augmentin Syrup 156.25mg|Amoxycillin 125mg; Clavulanic Acid 31.25mg/5ml|90ml|169.06
9264|GSK|Augmentin Syrup 156.25mg|Amoxycillin 125mg; Clavulanic Acid 31.25mg/5ml|60ml|131.20
18360|GSK|Augmentin Syrup 312.5mg|Amoxycillin 250mg; Clavulanic Acid 62.50mg/5ml|75ml|201.37
18360|GSK|Augmentin Syrup 312.5mg|Amoxycillin 250mg; Clavulanic Acid 62.50mg/5ml|90ml|274.99
18360|GSK|Augmentin Syrup 312.5mg|Amoxycillin 250mg; Clavulanic Acid 62.50mg/5ml|60ml|208.24
17297|GSK|Augmentin Tablet 625mg|Amoxycillin 500mg; Clavulanic Acid 125mg|15's|452.24
17297|GSK|Augmentin Tablet 625mg|Amoxycillin 500mg; Clavulanic Acid 125mg|10's|307.12
17297|GSK|Augmentin Tablet 625mg|Amoxycillin 500mg; Clavulanic Acid 125mg|6's|201.10
52208|GSK|Augmentin Drops|Amoxycillin 50mg; Clavulanic Acid 12.5mg|20ml|
70662|GSK|Augmentin Syrup 457mg/5ml|Amoxycillin 400mg, Clavulanic Acid 57mg|35ml|
70662|GSK|Augmentin Syrup 457mg/5ml|Amoxycillin 400mg, Clavulanic Acid 57mg|70ml|
22244|GSK|Augmentin Tablet 1g|Amoxycillin 875mg; Clavulanic Acid 125mg|6's|
22244|GSK|Augmentin Tablet 1g|Amoxycillin 875mg; Clavulanic Acid 125mg|10's|
6747|GSK|Augmentin Tablet 375mg|Amoxycillin 250mg; Clavulanic Acid 125mg|15's|
6747|GSK|Augmentin Tablet 375mg|Amoxycillin 250mg; Clavulanic Acid 125mg|6's|
48597|GNX|Ribavil Tablet 400mg|Ribavirin….400mg|10's|123.86
48598|GNX|Ribavil Tablet 600mg|Ribavirin…600mg|10's|165.15
224|SAN|Avil Tablet|Pheneramine maleate ….25mg|5x50's|218.33
225|SAN|Avil Tablet|Pheniramine maleate ...50mg|2x50|89.56
226|SAN|Avil Injection|Pheniramine maleate|50's|301.16
5323|SAN|Avil Syrup|Pheniramine maleate...15mg/5ml|60ml Bottle|41.67
5323|SAN|Avil Syrup|Pheniramine maleate...15mg/5ml|90ml Bottle|62.70
227|SAN|Avil Retard Tablet|Pheneramine maleate ….75mg|100's|255.56
85166|GNT|Navilox 400mg Tab|Each Tablet contains: Moxifloxacin (as Hydrochloride)= 400 mg|5's|631.36
11399|SJG|Rexavil Injection|Pheniramine Maleate ... 22.7 mg|50 x 1 ml|161.50
11399|SJG|Rexavil Injection|Pheniramine Maleate ... 22.7 mg|100 x 2 ml|318.74
77122|MCO|Glitavil Plus Tablets|Each Film Coated Tablet Contains Vildagliptin: 50 mg Metformin Hydrochloride: 850 mg|28's|2042.61
77195|MCO|Glitavil Tablets|Each Film Coated Tablet Contains Vildagliptin: 50 mg|10's|439.00
22201|NOV|Azomax 200 mg Susp|Azithromycin|15 ml|311.25
22201|NOV|Azomax 200 mg Susp|Azithromycin|25 ml|478.86
22200|NOV|Azomax 250 mg Cap|Azithromycin|10's|462.89
22200|NOV|Azomax 250 mg Cap|Azithromycin|12's|555.47
45415|NOV|Azomax 500 mg Tab|Azithromycin|6's|383.70
91139|GSK|Betnesol Drops|Betamethasone sodium phosphate 0.1% w/v|7.5ml|48.27
249|GSK|Betnesol eye Ointment|Betamethasone sodium phosphate 0.1% w/w|5g|29.20
91140|GSK|Betnesol N Drops|Betamethasone sodium phosphate 0.1% w/v, Neomycin sulphate 0.5% w/v|7.5ml|48.27
251|GSK|Betnesol N eye Ointment|Betamethasone sodium phosphate 0.1% w/v, Neomycin Sulphate 0.5% w/v|5g|27.95
262|GSK|Betnesol Tablet|Betamethasone sodium phosphate 0.5mg|20's|37.35
262|GSK|Betnesol Tablet|Betamethasone sodium phosphate 0.5mg|100's|179.24
89269|GSK|Betnesol Injection|Betamethasone sodium phosphate 4mg/ml|5's|93.40
256|GSK|Betnovate Cream|Betamethasone Valerate 0.1% w/w|5g|21.54
256|GSK|Betnovate Cream|Betamethasone Valerate 0.1% w/w|10g|41.86
256|GSK|Betnovate Cream|Betamethasone Valerate 0.1% w/w|30g|104.86
257|GSK|Betnovate Ointment|Betamethasone Valerate 0.1% w/w|5g|21.54
257|GSK|Betnovate Ointment|Betamethasone Valerate 0.1% w/w|10g|41.86
257|GSK|Betnovate Ointment|Betamethasone Valerate 0.1% w/w|30g|104.86
252|GSK|Betnovate N lotion|Betamethasone Valerate 0.1% w/v, Neomycin Sulphate 0.5% w/v|20ml|69.25
252|GSK|Betnovate N lotion|Betamethasone Valerate 0.1% w/v, Neomycin Sulphate 0.5% w/v|60ml|198.17
255|GSK|Betnovate N Ointment|Betamethasone Valerare 0.1% w/w, Neomycin Sulphate 0.5% w/w|10g|46.52
255|GSK|Betnovate N Ointment|Betamethasone Valerare 0.1% w/w, Neomycin Sulphate 0.5% w/w|30g|118.80
253|GSK|Betnovate lotion|Betamethasone valerate 0.1% w/v|20ml|75.63
253|GSK|Betnovate lotion|Betamethasone valerate 0.1% w/v|60ml|216.18
254|GSK|Betnovate N Cream|Betamethasone Valerate 0.1% w/w, Neomycin Sulphate 0.5% w/w|10g|46.52
254|GSK|Betnovate N Cream|Betamethasone Valerate 0.1% w/w, Neomycin Sulphate 0.5% w/w|15g|62.36
254|GSK|Betnovate N Cream|Betamethasone Valerate 0.1% w/w, Neomycin Sulphate 0.5% w/w|30g|118.80
254|GSK|Betnovate N Cream|Betamethasone Valerate 0.1% w/w, Neomycin Sulphate 0.5% w/w|20g|79.19
256|GSK|Betnovate Cream|Betamethasone Valerate 0.1% w/w|20g|72.03
257|GSK|Betnovate Ointment|Betamethasone Valerate 0.1% w/w|20g|72.03
255|GSK|Betnovate N Ointment|Betamethasone Valerare 0.1% w/w, Neomycin Sulphate 0.5% w/w|15g|48.10
255|GSK|Betnovate N Ointment|Betamethasone Valerare 0.1% w/w, Neomycin Sulphate 0.5% w/w|20g|79.19
44255|BH|Britanyl Syrup|Each ml contains: Terbutaline Sulphate….0.3mg|60 ml|48.38
44256|BH|Britanyl Injection|Each 1ml contains: Terbutaline Sulphate…...0.5mg|5’s amp|87.63
44254|BH|Britanyl 2.5mg Tablet|Each Tablet contains: Terbutaline Sulphate….. 2.5mg|100’s|207.71
7850|ABT|BRUFEN Tablet 600MG|Each Tablet contains: Ibuprofen 600mg.|3X12's|170.03
18388|ABT|BRUFEN RETARD Tablet 800MG|Each Tablet contains: Ibuprofen 800mg.|2 X 12's|169.35
12447|ABT|BRUFEN Cream|Each 100gm contains: Ibuprofen 10gm.|30GM|78.48
70851|ABT|BRUFEN DS Suspension|Each 5ml contains: Ibuprofen 200mg in an orange flavored Syrup base.|120ML|90.00
70851|ABT|BRUFEN DS Suspension|Each 5ml contains: Ibuprofen 200mg in an orange flavored Syrup base.|90ML|82.57
70851|ABT|BRUFEN DS Suspension|Each 5ml contains: Ibuprofen 200mg in an orange flavored Syrup base.|60ML|47.87
44415|ABT|BRUFEN PLUS Tablet|Each film coated Tablet contains: Ibuprofen 200mg, Codeine phosphate 20mg.|2X10's|141.69
72|ABT|BRUFEN Tablet 200MG|Each Tablet contains: Ibuprofen 200mg.|10X10S|276.00
1541|ABT|BRUFEN Tablet 400MG|Each Tablet contains: Ibuprofen 400mg.|25X10S|632.00
4595|ABT|BRUFEN Suspension|Each 5ml contains: Ibuprofen 100mg in an orange flavored Syrup base.|90ML|48.88
4595|ABT|BRUFEN Suspension|Each 5ml contains: Ibuprofen 100mg in an orange flavored Syrup base.|120ML|75.00
61940|MED|Medibrufen 400mg Tablet|Each tablet Contains. Ibuprofen 400 mg|25x10's|572.72
61941|MED|Medibrufen 200mg Tablet|Each tablet Contains. Ibuprofen 200 mg|100's|276.00
61947|MED|Medibrufen suspension|Each 5 ml Contains. Ibuprofen 100 mg|90ml|22.15
89120|GSKC|CaC-1000 Plus Effervesent Tablet Cola Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|20's|343.35
89120|GSKC|CaC-1000 Plus Effervesent Tablet Cola Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|10's|180.71
89122|GSKC|CaC-1000 Plus Effervesent Tablet Lemon Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|20's|343.35
89122|GSKC|CaC-1000 Plus Effervesent Tablet Lemon Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|10's|180.71
84750|GSKC|CaC-1000 Plus Effervesent Tablet Mango Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|20's|343.35
84750|GSKC|CaC-1000 Plus Effervesent Tablet Mango Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|10's|180.71
89121|GSKC|CaC-1000 Plus Effervesent Tablet Orange Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|20's|343.35
89121|GSKC|CaC-1000 Plus Effervesent Tablet Orange Flv|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg, Vitamin-C 500mg, Cholecalciferol 10mg, Py...|10's|180.71
84642|GSKC|CaC-1000 Effervesent Tablet|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg and Vitamin-C 500mg|5's|48.88
84642|GSKC|CaC-1000 Effervesent Tablet|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg and Vitamin-C 500mg|10's|82.83
84642|GSKC|CaC-1000 Effervesent Tablet|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg and Vitamin-C 500mg|20's|156.15
84642|GSKC|CaC-1000 Effervesent Tablet|Calcium Lactate Gluconate 1000mg, Calcium carbonate 327mg and Vitamin-C 500mg|30's|228.12
77219|WIM|Cal-Dee Injection 5mg/ml (Cholecalciferol)|Each 1 ml amp contains: Cholecalciferol (Vit D3)……………...5mg|1x1ml|155.38
55961|AMA|Facal-D 0.5mcg Tablet|Each Tablet contains: Alfacalcidol ………………. 0.5mcg|10’s|222.18
86820|AMA|Facal-D 1mcg Tablet|Each Tablet contains: Alfacalcidol ………………………… 1mcg|1x10’s|290.43
26977|SER|Diamicron MR|Gliclazide …..30mg|20's|306.93
59974|SER|Diamicron MR 60|Gliclazide …..60mg|20's|440.86
152|RB|DISPRIN Tablet|Acetyl Salicylic Acid BP…..300 mg|100'S|188.91
152|RB|DISPRIN Tablet|Acetyl Salicylic Acid BP ……..300 mg|600'S|1133.85
14828|RB|DISPRIN CV Tablet|Aspirin BP …..100mg|30'S|48.08
39144|PTEC|Mecotec Injection 500mcg|Each ml contains: Mecobalamine ….500 mcg|10|672.07
33636|PTEC|Mecotec 500mcg Tablet|Each Tablet contains: Mecobalamin …… 500mcg|100|837.17
33636|PTEC|Mecotec 500mcg Tablet|Each Tablet contains: Mecobalamin …… 500mcg|30|251.30
4434|ETH|Phenobarbitone Tablet 30mg|Phenobarbitone…30mg|100's|60.47
89749|FOZ|Phenofoz Tablet 30mg|Phenobarbitone….30mg|3x10's|18.98
37533|GNX|Genoxen Tablet 500mg|Naproxen Sodium….500mg|2 x 10's|211.81
37531|GNX|Genovax Tablet 10mg|Atorvastatin….10mg|10's|353.71
37537|GNX|Genovax Tablet 20mg|Atorvastatin….20mg|10's|517.83
42242|GNX|Genovax Tablet 40mg|Atorvastatin….40mg|10's|459.82
55855|GNX|Genovax Tablet 80mg|Atorvastatin….80mg|10's|847.40
57713|GNX|Genovax-E 10/10mg Tablet|Atorvastatin 10mg + Ezetimibe 10mg|10's|292.21
18385|GEO|GENOM Injection 80mg|Each 2 ml contains: Gentamicin…………….80 mg (as Gentamicin sulphate)|10x2ml|334.68
42133|GEO|FENOFEX Tablet 120mg|Each film coated Tablet contains: Fexofenadine Hydrochloride…...120mg|10's|157.51
42134|GEO|FENOFEX Tablet 180mg|Each film coated Tablet contains: Fexofenadine Hydrochloride……180mg|10's|203.68
42132|GEO|FENOFEX Tablet 60mg|Each film coated Tablet contains: Fexofenadine Hydrochloride……60mg|10's|74.68
29418|GEO|GENOM Injection 40mg|Each 2 ml contains: Gentamicin…………….40mg (as Gentamincin sulphate)|3x1ml|44.81
87348|GLO|Protole Injection 40mg (Powder for Solution for intravenous Injection)|Each Vial Contains : Omeprazole sodium eq.to Omeprazole…..40mg (As Per Innovator’s Specification)|1’s|398.75
35967|GLO|Renorm Tablet 10mg|Each Tablet contains: Atorvastatin Calcium Trihydrate eq. to Atorvastatin.. 10mg|1x10's|344.06
35968|GLO|Renorm Tablet 20mg|Each Tablet contains: Atorvastatin Calcium Trihydrate eq. to Atorvastatin….. 20mg|1x10's|503.70
87349|GLO|Esmazole Injection 40mg/vial (Powder for Solution for intravenous Injection)|Each Vial Contains : Esomeprazole sodium eq.to Esomeprazole…..40mg (As Per Innovator’s Specification...|1’s|352.77
89631|GLO|Renocept Tablet 500mg|Each Tablet contains: Mycophenolate Mofetil…500mg (USP Specification)|10's|1292.67
89631|GLO|Renocept Tablet 500mg|Each Tablet contains: Mycophenolate Mofetil…500mg (USP Specification)|20's|2585.35
89631|GLO|Renocept Tablet 500mg|Each Tablet contains: Mycophenolate Mofetil…500mg (USP Specification)|50's|6463.37
7467|SAMI|PENORIT 10mg+0.02mg Tablet|Norethisterone Acetate 10mg + Ethinyloestradiol 0.02mg|20's|182.51
70788|SAMI|RENOVA 320mg Tablet|Gemifloxacin….320mg|7's|1555.28
61917|EVO|Tenova 300 mg Tablet|Tenofovir……300mg|3 x 10's|4748.15
97082|SCI|Teno-Alf 25mg Tablet|Tenofovir Alafenamide….25mg|10's|995.50
97082|SCI|Teno-Alf 25mg Tablet|Tenofovir Alafenamide….25mg|30's|2985.40
90358|SAF|Tenosaf-B 300mg Tablet|Tenofovir Disoproxil Fumarate e.q to Tenofovir Disoproxil….300mg|30’s|4463.43
89442|SAF|Xenocit Syrup|Levocetirizine 2HCL|60ml|48.37
89442|SAF|Xenocit Syrup|Levocetirizine 2HCL|120ml|91.76
89961|SAF|Xenocit 5mg Tablet|Levocetirizine 2HCL…..5mg|10's|76.01
89961|SAF|Xenocit 5mg Tablet|Levocetirizine 2HCL…..5mg|20's|149.26
24095|SRL|Fenogal 200mg Capsule|Fenofibrate….200mg|10's|121.46
98328|SIV|Tenorains 300mg Tablet|Each Tablet contains: Tenovofir disproxil fumarate……..300mg (IP specification)|30's|4463.43
64834|SIV|Macsol N/3 Intravenous|Each 100ml contains Dextrose …………3.3gm Sodium chloride ……0.3gm Water For Injection qs to … 100ml (Ma...|1000ml|55.05
64834|SIV|Macsol N/3 Intravenous|Each 100ml contains Dextrose …………3.3gm Sodium chloride ……0.3gm Water For Injection qs to … 100ml (Ma...|500ml|45.42
27929|PTEC|Tenozide Tablet|Each Tablet contains: Lisinopril Dihydrate eq. to Lisinopril ...20mg Hydrochlorothiazide….12.50mg|14's|341.08
22375|PTEC|Glurenor Tablet|Each Tablet contains: Gemifloxacin as Mesylate … 320mg|20|296.25
15623|ICI|Tenormin Tablet 25mg|Atenolol|14's|
9562|ICI|Tenoret-50 Tablet|(atenolol + Chlorthalidone) 50mg+12.5mg|14's|
4396|ICI|Tenormin Tablet 100mg|Atenolol|14's|184.64
7167|ICI|Tenormin Tablet 50mg|Atenolol|14's|120.97
97713|IQRA|Caspro 2mg / ml Intravenous Infusion|Each 100ml Infusion bottle contains: Ciprofloxacin (as lactate)………....200mg|100ml|123.05
97714|IQRA|Lebact 5mg/ml Intravenous Infusion|Each 100ml Infusion bottle contains: Levofloxacin (as Hemihydrate)…………500mg (JP Specifications)|100ml|307.09
97715|IQRA|Q-Mol 10mg/ml Intravenous Infusion|Each 100ml Infusion bottle contains: Paracetamol…………………...…1000mg|100ml|98.44
67052|MAC|Alenor Syrup|Desloratadine.. 2.5mg|120ml|121.46
67053|MAC|Alenor Reditab Tablet|Desloratadine.. 2.5mg|10|88.87
8162|ABT|ENTAMIZOLE DS Tablet|Each Tablet Contains: Diloxanide Furoate 500mg, Metronidazole 400mg.|15S|107.00
44309|HQ|Eskem Capsule|Esomeprazole 20mg|14's|230.83
44310|HQ|Eskem Capsule|Esomeprazole 40mg|14's|438.59
92691|HQ|Eskem Injection|Esomeprazole 40 mg|1's|365.26
32960|SHA|Esso-20mg Capsule|Each Capsule Contains:- Delayed relese pellets of Esomeprazole magnesium Trihydrate eq.to Esomeprazo...|14's|235.23
32960|SHA|Esso-20mg Capsule|Each Capsule Contains:- Delayed relese pellets of Esomeprazole magnesium Trihydrate eq.to Esomeprazo...|10's|176.78
32961|SHA|Esso-40mg Capsule|Each Capsule Contains:- Delayed relese pellets of Esomeprazole magnesium Trihydrate eq.to Esomeprazo...|14|447.07
32961|SHA|Esso-40mg Capsule|Each Capsule Contains:- Delayed relese pellets of Esomeprazole magnesium Trihydrate eq.to Esomeprazo...|10's|336.04
54490|SHA|Esso-40 Injection I.V|Each vial contains:- Esomeprazole Sodium equivalent to Esomeprazole….40mg|1's|438.31
52624|SHA|Esso-20 Tablet|Esomeprazole magnesium Trihydrate eq. to Esomeprazole…………..20mg|14's|173.86
52625|SHA|Esso-40 Tablet|Esomeprazole magnesium Trihydrate eq. to Esomeprazole…………..40mg|14's|289.28
67028|LEM|Essocam 20mg Capsule|Each Capsule Contains: Esomeprazole enteric coated pellets eq to Esomeprazole.. 20mg|14's|161.58
67029|LEM|Essocam 40mg Capsule|Each Capsule Contains: Esomeprazole enteric coated pellets eq to Esomeprazole...40mg|14's|268.85
87030|FED|Essofed 40mg Injection|Esomeprazole as sodium…40mg|1's|348.76
75511|FED|Essofed - 20 Capsule|Esomeprazole magnesium trihydrate enteric coated pellets eq. to esomeprazole….20mg|2 x 7's|167.92
75512|FED|Essofed - 40 Capsule|Esomeprazole magnesium trihydrate enteric coated pellets eq. to esomeprazole….40mg|2 x 7's|455.78
95365|EVL|Clessol Tablet 40mg|Pantoprazole Sodium Sesquihydrate|2 x 7's|325.88
95365|EVL|Clessol Tablet 40mg|Pantoprazole Sodium Sesquihydrate|2 x 7's|325.88
77990|NOR|Essonor 20mg Capsules|Esomperazole 20mg(as mg trihydrate)|2 x 7’s|150.54
77991|NOR|Essonor 40mg Capsules|Esomperazole 40mg(as mg trihydrate)|2 x 7’s|250.47
62480|HOO|Capsule Essopel insta|Esomeprazole Magnesium Trihdrate enteric coated Pellets 22.5% w/w eq. to Esomeprazole…….40mg|2x7's|279.39
62480|HOO|Capsule Essopel insta|Esomeprazole Magnesium Trihdrate enteric coated Pellets 22.5% w/w eq. to Esomeprazole…….40mg|1x10's|198.96
62481|HOO|Capsule Essopel insta|Esomeprazole Magnesium Trihdrate enteric coated Pellets 22.5% w/w eq. to Esomeprazole…...20mg|2x7's|167.92
62481|HOO|Capsule Essopel insta|Esomeprazole Magnesium Trihdrate enteric coated Pellets 22.5% w/w eq. to Esomeprazole…...20mg|1x10's|119.94
86357|HOO|Essopel insta 40mg Scahet|Enteric Coated Pellets of Esomeprazole magnesium Trihydrate eq. Esomeprazole….40mg|14's|306.20
86358|HOO|Essopel insta 20mg Scahet|Enteric Coated Pellets of Esomeprazole magnesium Trihydrate eq. Esomeprazole…...20mg|14's|183.44
102863|GETZ|Fexet Oral Suspension 30mg/5ml|Each 5ml contains: Fexofenadine Hydrochloride …. 30mg|60ml|74.68
29435|GETZ|Fexet Tablet 120mg|Each film-coated Tablet contains: Fexofenadine HCl… 120mg|20's|446.42
29436|GETZ|Fexet Tablet 180mg|Each film-coated Tablet contains: Fexofenadine HCl… 180mg|20's|607.41
29434|GETZ|Fexet Tablet 60mg|Each film-coated Tablet contains: Fexofenadine HCl… 60mg|20's|267.84
39099|GETZ|Fexet-D Tablet 60mg + 120mg|Each film-coated Tablet contains: Fexofenadine HCl… 60mg Pseudoephedrine HCl… 120mg|10's|125.65
5102|SAN|Flagyl Infusion|Metronidazole|100ml|144.70
1214|SAN|Flagyl Suspension|Metronidazole ...200mg/5ml|120ml Bottle|95.05
1214|SAN|Flagyl Suspension|Metronidazole... 200mg/5ml|90ml Bottle|72.57
1214|SAN|Flagyl Suspension|Metronidazole ...200mg/5ml|60ml Bottle|48.38
827|SAN|Flagyl Tablet|Metronidazole ….400mg|20x10|444.86
827|SAN|Flagyl Tablet|Metronidazole ….400mg|300's|611.03
64850|SAN|Flagyl Plus Suspension|Benzoyl Metronidazole 200mg+ Diloxanide Furoate 250mg|60ml Bottle|52.92
64850|SAN|Flagyl Plus Suspension|Benzoyl Metronidazole 200mg+ Diloxanide Furoate 250mg|90ml Bottle|78.63
55977|SAN|Flagyl Plus Tablet|Benzoyl Metronidazole 400mg+ Diloxanide Furoate 500mg|15's|107.98
910|SAN|Flagyl Tablet|Metronidazole ….200mg|20 x 10|302.37
10077|GSK|Fortum Injection 1g|Ceftazidime|1's|375.96
15819|GSK|Fortum Injection 250mg|Ceftazidime|1's|131.57
10078|GSK|Fortum Injection 500mg|Ceftazidime|1's|
16024|RB|Gaviscon Liquid|Each 10ml contains; Sodium Alginate…500mg Sodium Bicarbonate…..267mg|120 ml|91.38
16024|RB|Gaviscon Liquid|Each 10ml contains; Sodium Alginate…500mg Sodium Bicarbonate……..267mg|240 ml|185.33
67066|RB|Gaviscon Advance|Each 10ml contains:- Sodium Alginate...........1000mg Potassium Bicarbonate........200mg|120 ml|155.87
44360|GETZ|Getformin Tablet 1mg+500mg|Each film-coated Tablet contains: Glimepiride… 1mg Metformin HCl... 500mg|30’s|219.15
44126|GETZ|Getformin Tablet 2mg+500mg|Each film-coated Tablet contains: Glimepiride… 2mg Metformin HCl... 500mg|30’s|360.87
42375|IND|Indazole Capsule 20mg|Esomeprazole 20mg/Capsule (as Esomeprazole Magnesium Trihydrate)|14's|248.38
42376|IND|Indazole Capsule 40mg|Esomeprazole 40mg/Capsule (as Esomeprazole Magnesium Trihydrate)|14's|471.91
95079|IND|Indazole Injection 40mg IV|Esomeprazole (as sodium) 40mg|1's|295.19
538|ICI|INDERAL Tablet 40mg|Propranolol|50's|210.57
531|ICI|INDERAL Tablet 10mg|Propranolol|50's|98.27
53278|GETZ|Lipiget EZ Tablet 10mg+10mg|Each Tablet contains: Atorvastatin … 10mg (as atorvastatin calcium trihydrate) Ezetimibe … 10mg|1 x 10's|730.51
73714|GETZ|Lipiget EZ Tablet 20mg + 10mg|Each Tablet contains: Atorvastatin … 20mg (as atorvastatin calcium trihydrate) Ezetimibe … 10mg|10's|489.75
73715|GETZ|Lipiget EZ Tablet 40mg + 10mg|Each Tablet contains: Atorvastatin … 40mg (as atorvastatin calcium trihydrate) Ezetimibe … 10mg|10's|698.61
29956|GETZ|Lipiget Tablet 10mg|Each film-coated Tablet contains: Atorvastatin ………10mg (as calcium trihydrate salt)|10's|297.12
29956|GETZ|Lipiget Tablet 10mg|Each film-coated Tablet contains: Atorvastatin …………10mg (as calcium trihydrate salt)|30's|820.62
29956|GETZ|Lipiget Tablet 10mg|Each film-coated Tablet contains: Atorvastatin ………10mg (as calcium trihydrate salt)|100's|2228.41
29957|GETZ|Lipiget Tablet 20mg|Each film-coated Tablet contains: Atorvastatin……….20mg (as calcium trihydrate salt)|10's|564.53
29957|GETZ|Lipiget Tablet 20mg|Each film-coated Tablet contains: Atorvastatin……….20mg (as calcium trihydrate salt)|30's|1557.76
29957|GETZ|Lipiget Tablet 20mg|Each film-coated Tablet contains: Atorvastatin……….20mg (as calcium trihydrate salt)|100's|3883.79
29958|GETZ|Lipiget Tablet 40mg|Each film-coated Tablet contains: Atorvastatin……….40mg (as calcium trihydrate salt)|10's|1117.74
29958|GETZ|Lipiget Tablet 40mg|Each film-coated Tablet contains: Atorvastatin……….40mg (as calcium trihydrate salt)|30's|3084.40
29958|GETZ|Lipiget Tablet 40mg|Each film-coated Tablet contains: Atorvastatin……….40mg (as calcium trihydrate salt)|100's|8085.93
34401|WIL|MODLIP Tablet|Simvastatin 10mg|1x10's|220.65
34402|WIL|MODLIP Tablet|Simvastatin 20mg|1x10's|332.31
34403|WIL|MODLIP Tablet|Simvastatin 40mg|1x10's|551.63
33890|GETZ|Nexum Capsule 20mg|Each Capsule contains: Enteric-coated pellets of Esomeprazole magnesium trihydrate equivalent to Eso...|2x7's|248.37
33891|GETZ|Nexum Capsule 40mg|Each Capsule contains: Enteric-coated pellets of Esomeprazole magnesium trihydrate equivalent to Eso...|2x7's|471.91
50651|GETZ|Nexum IV 40mg|Each vial contains: Esomeprazole sodium equivalent to esomeprazole...40mg (Suitably buffered)|1's|438.31
32430|GETZ|Nexum Tablet 20mg|Each Tablet contains: Esomeprazole magnesium trihydrate equivalent to Esomeprazole … 20mg|14's|244.87
32431|GETZ|Nexum Tablet 40mg|Each Tablet contains: Esomeprazole magnesium trihydrate equivalent to Esomeprazole … 40mg|14's|465.26
61943|MED|M-Nexum 550mg Tablet|Each Tablet Contains. Naproxen sodium 550 mg|20's|180.90
11825|PFZ|Norvasc Tablet|Amlodipine (besylate)…...5mg|20's|274.28
11826|PFZ|Norvasc Tablet|Amlodipine (besylate)…...10mg|20's|536.48
89106|PFZ|Norvasc V 10mg/160mg Tablet|Amlodipine (besylate)….10mg Valsartan……..160mg|2x7's|551.29
89106|PFZ|Norvasc V 10mg/160mg Tablet|Amlodipine (besylate)….10mg Valsartan……..160mg|30's|1157.70
89105|PFZ|Norvasc V 5mg/160mg Tablet|Amlodipine (besylate)….5mg Valsartan ………..160mg|2x7's|469.82
89105|PFZ|Norvasc V 5mg/160mg Tablet|Amlodipine (besylate)….5mg Valsartan ………..160mg|30's|986.61
89104|PFZ|Norvasc V 5mg/80mg Tablet|Amlodipine (besylate)…..5mg Valsartan…..80mg|2x7's|328.60
89104|PFZ|Norvasc V 5mg/80mg Tablet|Amlodipine (besylate)…..5mg Valsartan…..80mg|30's|690.06
58052|OBS|Co-Novatec 10/12.5mg Tablet|Lisinopril & Hydrochlorothiazide|14's|191.86
55575|OBS|Co-Novatec 20mg+12.5mg Tablet|Lisinopril & Hydrochlorothiazide|30's|628.65
55575|OBS|Co-Novatec 20mg+12.5mg Tablet|Lisinopril & Hydrochlorothiazide|28's|594.37
12853|OBS|Novatec 10mg Tablet|Lisinopril|30's|522.10
12852|OBS|Novatec 5mg Tablet|Lisinopril|30's|266.69
58051|OBS|Novatec 20mg Tablet|Lisinopril|10's|174.79
27196|SRL|Nuberol Fort Tablet|Paracetamol + Orphenadine Citrate (650mg + 50mg)|15's|97.77
27196|SRL|Nuberol Fort Tablet|Paracetamol + Orphenadine Citrate (650mg + 50mg)|20's|112.70
27196|SRL|Nuberol Fort Tablet|Paracetamol + Orphenadine Citrate (650mg + 50mg)|30's|161.58
27196|SRL|Nuberol Fort Tablet|Paracetamol + Orphenadine Citrate (650mg + 50mg)|50's|259.35
27196|SRL|Nuberol Fort Tablet|Paracetamol + Orphenadine Citrate (650mg + 50mg)|100's|520.06
36227|SRL|Nuberol Plus|Paracetamol….450mg Orphenadrine…..35mg Caffeine…..60mg|100's|302.36
73516|SRL|Nuberol She Tablet|Paracetamol...…500mg Pamabrom…...25mg|100's|196.54
74301|SIV|Nuberol-P IV Infusion|Each 100ml Contains ;- Paracetamol --------1gm|100ml|110.10
102348|HCP|Zedrant Reduced Osmolarity ORS Sachet|Each Sachet contains: Glucose Anhydrous……….……13.5 g. Sodium Citrate……………….….2.9 g. Sodium Chloride……...|20's|307.90
88203|TAB|ZATRIK (Low Osmolarity ORS)|Sodium chloride 1.3gm, Potassium chloride 0.75gm, Trisodium citrate dihydrate 1.45gm, Glucose anhydr...|20's|212.65
45416|ATCO|OSMOLAR ORS|Each Sachet contains:- Sodium Chloride 1.3g Potassium Chloride 0.75g + Trisoiudm Citrate Dihydrate 1...|20's|220.20
80782|NAB|Normolyte Low Osmolarity|Lemon Sodium Chl. 2.6g + Trisodium Cit. 2.9g + Pot. Ch. 1.5g + Glucose 13.5g|1's|12.94
80782|NAB|Normolyte Low Osmolarity|Lemon Sodium Chl. 2.6g + Trisodium Cit. 2.9g + Pot. Ch. 1.5g + Glucose 13.5g|20's|258.74
80783|NAB|Normolyte Low Osmolarity|Orange Sodium Chl. 2.6g + Trisodium Cit. 2.9g + Pot. Ch. 1.5g + Glucose 13.5g|1's|12.94
80783|NAB|Normolyte Low Osmolarity|Orange Sodium Chl. 2.6g + Trisodium Cit. 2.9g + Pot. Ch. 1.5g + Glucose 13.5g|20's|258.74
70854|AGP|OSNATE D Suspension|Ossien Mineral Complex & Vit D|60ml|207.37
70854|AGP|OSNATE D Suspension|Ossein Mineral Complex & Vit D|120ml|394.00
55948|AGP|OSNATE D Tablet 830MG/400IU|Ossien Mineral Complex & Vit D|30's|333.27
101140|GSKC|Children's Panadol Drops|Paracetamol 80mg/0.8ml|20ml|45.37
101140|GSKC|Children's Panadol Drops|Paracetamol 80mg/0.8ml|30ml|67.50
101139|GSKC|Children's Panadol Liquid|Paracetamol 160mg/5ml|120ml|92.21
101139|GSKC|Children's Panadol Liquid|Paracetamol 160mg/5ml|100ml|77.10
101141|GSKC|Panadol Extra Tablet|Paracetamol 500mg & Caffeine 65mg|100's|182.47
101138|GSKC|Panadol Tablet|Paracetamol 500mg|200's|312.55
76453|GSK|Panadol Forte Suspension|Paracetamol|90ml|76.34
97070|GSK|Panadol Extend Tablet|Paracetamol|20's|107.00
13113|GSK|Panadol CF Tablet|Paracetamol 500mg, Pseudoephedrine HCl 60mg, & Chlorpheniramine maleate 4mg|100's|379.67
94797|GSK|Panadol CF Day Caplets|Paracetamol 500mg & Phenylephrine HCl 5mg|100's|354.22
76453|GSK|Panadol Forte Suspension|Paracetamol 250mg/5ml|60ml|46.55
73487|GSK|Panadol Expectorant Syrup|Each 5ml contains: Guaifenesin 100mg, Phenylephrine HCl +5mg & Triprolidine HCl 1.25mg|90ml|47.52
138|PFZ|Ponstan Tablet|Mefenamic Acid …..250mg|600's|1073.40
28760|PFZ|Ponstan Flash Tablet|Mefenamic Acid ……..250mg|100's|269.10
5539|PFZ|Ponstan Suspension|Mefenamic Acid -|60ml|50.19
6978|PFZ|Ponstan Forte Tablet|Mefenamic Acid…..500mg|200's|602.11
19364|GETZ|Risek Capsule 20mg|Each Capsule contains: Enteric-coated pellets of omeprazole equivalent to omeprazole ... 20mg|2 x 7's|660.46
22109|GETZ|Risek Capsule 40mg|Each Capsule contains: Enteric-coated pellets of omeprazole equivalent to omeprazole ... 40mg|14's|1105.15
58547|GETZ|Risek Insta Sachet 20mg + 1680mg|Each Sachet contains: Omeprazole…20mg Sodium Bicarbonate…1680mg (as buffer)|10's|170.69
58548|GETZ|Risek Insta Sachet 40mg + 1680mg|Each Sachet contains: Omeprazole…40mg Sodium Bicarbonate…1680mg (as buffer)|10's|275.25
24170|GETZ|Risek IV 40mg|Each vial contains: Omeprazole sodium equivalent to omeprazole...40mg|1's|431.43
24170|GETZ|Risek IV 40mg|Each vial contains: Omeprazole sodium equivalent to omeprazole...40mg|2's|862.87
23362|PFZ|Arthrotec Tablet|Diclofenic Sodium/ Misoprostol….50mg|20's|433.27
53327|SRL|Rotec 50 mg Tablet|Diclofenac Sodium + Misoprostol (50mg + 200mg)|2x10’s|332.22
58523|SRL|Rotec 75 mg Tablet|Diclofenac Sodium + Misoprostol (75mg + 200mg)|2x10’s|345.23
103607|DT|Azithrotech 250mg Capsule|Azithromycin as dehydrate …250mg|6's|163.71
103608|DT|Rithrotech 500mg Tablet|Clarithromycin …….. 500mg|10's|428.00
103609|DT|Rithrotech 250mg Tablet|Clarithromycin …….. 250mg|10's|256.80
103611|DT|Ciprotech 250mg Tablet|Ciprofloxacin as HCI … 250mg|10's|139.10
103612|DT|Ciprotech 500mg Tablet|Ciprofloxacin as HCI … 500mg|10's|230.05
20175|PLAT|PROTECT Tablet|GLICLAZIDE|20'S|138.13
19492|ASIA|VOREN MICROTECH CAPSULE 50MG|Each capsule contains Diclofenac Sodium 50mg (as enteric coated pellets)|100's|840.39
73718|GETZ|Rovista EZ Tablet 10mg + 10mg|Each film coated Tablet contains: Rosuvastatin calcium eq. to Rosuvastatin…..10mg Ezetimibe….10mg|10's|410.52
73717|GETZ|Rovista EZ Tablet 20mg + 10mg|Each film coated Tablet contains: Rosuvastatin calcium eq. to Rosuvastatin…..20mg Ezetimibe….10mg|10's|594.90
73716|GETZ|Rovista EZ Tablet 5mg + 10mg|Each film coated Tablet contains: Rosuvastatin calcium eq. to Rosuvastatin…..5mg Ezetimibe….10mg|10's|296.73
44044|GETZ|Rovista Tablet 10mg|Each film-coated Tablet contains: Rosuvastatin…10mg (as calcium salt)|10's|282.97
44045|GETZ|Rovista Tablet 20mg|Each film-coated Tablet contains: Rosuvastatin…20mg (as calcium salt)|10's|565.94
44043|GETZ|Rovista Tablet 5mg|Each film-coated Tablet contains: Rosuvastatin…5mg (as calcium salt)|10's|169.78
101365|FOZ|Sertrafoz Tablet 100mg|Sertraline…100mg|2x10's|1138.50
101366|FOZ|Sertrafoz Tablet 50mg|Sertraline…50mg|3x10's|860.20
89663|KAN|Kasertine 50mg Tablet|Each film coated Tablet contains:- Sertraline (as HCl)…..50mg|3x10's|923.34
89664|KAN|Kasertine 100mg Tablet|Each film coated Tablet contains:- Sertraline (as HCl)…..100mg|2x10's|1222.07
99201|ARP|Obsertin 50mg Tablet|Each film coated Tablet contains: Sertraline (as HCl)…50mg|30s|860.20
99202|ARP|Obsertin 100mg Tablet|Each film coated Tablet contains: Sertraline (as HCl)…100mg|20s|1138.50
32480|BH|Sert Tablet 100mg|Each Tablet contains: Sertraline HCl eq. to Sertraline….100mg|10's|702.69
32479|BH|Sert Tablet 50mg|Each Tablet contains: Sertraline HCl eq. to Sertraline….50mg|10's|366.96
78102|BAY|Jadelle Sine Inserter Implants|Levonorgestril|1 pouch of 2 implants|1653.39
46469|GEN|Losert-50 Tablet|Losartan Potassium…………………….50mg|2 x 10's|280.23
46470|GEN|Losert Plus Tablet|Losartan Potassium…….50mg Hydrochlorothiazide….12.50mg|2 x 10's|398.72
46471|GEN|Losert-25 Tablet|Losartan Potassium…………………….25mg|2 x 10's|154.13
85804|WIM|Lintex 100mg Tablet (Sertraline HCl)|Each Film coated Tablet contains: Sertraline as HCl……………………..100mg|2 x 10's|1306.95
96444|WIM|Lintex 50mg Tablet (Sertraline HCl)|Each Film coated Tablet contains: Sertraline as HCl……………………..50mg|30's|987.48
101035|FED|Fedsert 50mg Tablet|Sertraline as HCl….50mg|3x10's|748.00
101036|FED|Fedsert 100mg Tablet|Sertraline as HCl…100mg|2x10's|990.00
77755|BIO|Equasert 50mg Tablets|Each Tablet contains: Sertraline HCl 50mg|3 x 10's|941.81
77756|BIO|Equasert 100mg Tablets|Each Tablet contains: Sertraline HCl 100mg|20's|1246.51
77756|BIO|Equasert Tablets 100mg|Each Tablet contains: Sertraline HCl 100mg|30's|1869.76
92642|HUD|Sertazol Cream 2%|Sertazol (Sertaconazole) Cream 2%|10gm|255.28
96748|GULF|Sitatin-P Tablet|Sitagliptin(as phosphate Monohydrate) …..25mg|2x7's|421.25
96746|GULF|Sitatin-P Tablet|Sitagliptin(as phosphate Monohydrate) …..50mg|2x7's|688.16
96747|GULF|Sitatin-P Tablet|Sitagliptin(as phosphate Monohydrate) …..100mg|2x7's|1168.86
55476|EVO|Inosita 100 mg Tablet|Sitagliptin…..100mg|28s|5079.54
55474|EVO|Inosita 25 mg Tablet|Sitagliptin……25mg|28s|1825.42
55475|EVO|Inosita 50 mg Tablet|Sitagliptin….50mg|28s|3041.59
55486|EVO|Inosita Plus 50/1000 Tablet|Sitagliptin 50mg Metformin….1000mg|28s|3102.98
55477|EVO|Inosita Plus 50/500 Tablet|Sitagliptin 50mg Metformin….500mg|28s|3072.29
83004|EVO|Inosita Plus 50/850 Tablet|Sitagliptin..50mg Metformin….850mg|28s|1347.22
83004|EVO|Inosita Plus Tablet 50/850mg|Sitagliptin…50mg Metformin…..850mg|14's|640.20
55476|EVO|Inosita 100 mg Tablet|Sitagliptin…….100mg|1 x 14's|3395.11
55475|EVO|Inosita 50 mg Tablet|Sitagliptin……..50mg|1 x 14's|2033.00
55486|EVO|Inosita Plus 50/1000 Tablet|Sitagliptin…50mg Metformin…..1000mg|1 x 14's|2056.93
55477|EVO|Inosita Plus 50/500 Tablet|Sitagliptin….50mg Metformin…..500mg|1 x 14's|2036.77
83004|EVO|Inosita Plus 50/850 Tablet|Sitagliptin…..50mg Metformin…..850mg|10's|599.22
90993|EVO|Inosita Plus XR 50/500|Sitagliptin|14s|790.27
90991|EVO|Inosita Plus XR 50/1000|Sitagliptin|14s|807.92
55474|EVO|Inosita 25mg Tablet|Sitaglipti………..25mg|1 x 10's|814.71
90992|EVO|Inosita Plus XR 100/1000|Sitagliptin|14s|1319.83
77183|SAF|Alosita - Met 50mg/500mg Tablet|Sitagliptin….50mg Metformin….500mg|14’s|715.47
77183|SAF|Alosita - Met 50mg/500mg Tablet|Sitagliptin….50mg Metformin….500mg|28’s|1452.41
77184|SAF|Alosita - Met 50mg/1000mg Tablet|Sitagliptin….50mg Metformin….1000mg|14’s|858.57
77184|SAF|Alosita - Met 50mg/1000mg Tablet|Sitagliptin….50mg Metformin….1000mg|28’s|1742.89
77186|SAF|Alosita 50mg Tablet|Sitagliptin as Phosphates….50mg|14’s|1523.25
77187|SAF|Alosita 100mg Tablet|Sitagliptin as Phosphates….100mg|14’s|2031.00
55158|HIL|SITAGLU 25mg Tablet|SITAGLIPTIN….25MG|14's|1140.59
55159|HIL|SITAGLU 50mg Tablet|SITAGLIPTIN….50MG|14's|1900.99
55160|HIL|SITAGLU 100mg Tablet|SITAGLIPTIN….100MG|14's|3174.66
55161|HIL|SITAGLU MET 50/500 Tablet|SITAGLIPTIN PHOSPHATE…50MG METFORMIN HCL….500MG|14's|1920.00
88218|HIL|SITAGLU-MET 50/850 Tablet|SITAGLIPTIN PHOSPHATE…50MG METFORMIN HCL….850MG|14's|790.27
55162|HIL|SITAGLU MET 50/1000 Tablet|SITAGLIPTIN PHOSPHATE…50MG METFORMIN HCL….1000MG|14's|1939.01
98817|HIL|SITAGLU-MET XR 50/500 mg Tablet|SITAGLIPTIN PHOSPHATE….50MG METFORMIN HCL….500MG|14's|640.20
98818|HIL|SITAGLU-MET XR 100/1000 mg Tablet|SITAGLIPTIN PHOSPHATE….100MG METFORMIN HCL….1000MG|14's|1069.20
98819|HIL|SITAGLU-MET XR 50/1000 mg Tablet|SITAGLIPTIN PHOSPHATE….50MG METFORMIN HCL….1000MG|14's|654.50
90084|KAR|Karsita 50mg/500mg Tablet|Sitagliptin + Metformin Hydrochloride|10's|498.35
90084|KAR|Karsita 50mg/500mg Tablet|Sitagliptin + Metformin Hydrochloride|14'S|697.69
90084|KAR|Karsita 50mg/500mg Tablet|Sitagliptin + Metformin Hydrochloride|30'S|1375.70
90085|KAR|Karsita 50mg/1000mg Tablet|Sitagliptin + Metformin Hydrochloride|10's|522.96
90085|KAR|Karsita 50mg/1000mg Tablet|Sitagliptin + Metformin Hydrochloride|14'S|732.15
76233|MAC|Telsitan - H Tablet|Telmisartan + Hydrochlorothiazide80mg + 12.5mg|14's|831.39
57758|MAC|Telsitan - H Tablet|Telmisartan + Hydrochlorothiazide…….40mg + 12.5mg|28's|837.08
76234|MAC|Telsitan - H Tablet|Telmisartan + Hydrochlorothiazide…..80mg+ 25mg|14's|838.50
76233|MAC|Telsitan - H Tablet|Telmisartan + Hydrochlorothiazide…..80mg + 12.5mg|28's|1577.51
76234|MAC|Telsitan - H Tablet|Telmisartan + Hydrochlorothiazide…..80mg+ 25mg|28's|1584.62
44215|MAC|Telsitan Tablet|Telmisartan……….20mg|20|359.94
93176|CCL|SITA-MET XR 50/500|Sitagliptin 50mg + Metformin HCI (as ER)500mg|10's|564.87
93176|CCL|SITA-MET XR 50/500|Sitagliptin 50mg + Metformin HCI (as ER)500mg|14's|790.27
93177|CCL|SITA-MET XR 100/1000|Sitagliptin 100mg + Metformin HCI (as ER)1000mg|10's|942.35
93177|CCL|SITA-MET XR 100/1000|Sitagliptin 100mg + Metformin HCI (as ER)1000mg|14's|1319.83
93178|CCL|SITA-MET XR 50/1000|Sitagliptin 50mg + Metformin HCI (as ER) 1000mg|10's|577.09
93178|CCL|SITA-MET XR 50/1000|Sitagliptin 50mg + Metformin HCI (as ER) 1000mg|14's|807.92
18529|HIM|Spasfon Tab|Phloroglucinol+Trimethylphloroglucinol 80/80|30's|631.88
18530|HIM|Spasfon Inj|Hydrated Phloroglucinol+Trimethylphloroglucinol 40/0.04|6's|626.82
374|GSK|Thyroxine Tablet|Thyroxine sodium 50mcg|100's|151.18
38577|GLZ|Thyroxine Tablet (50 mcg)|Each Tablet Contains: Thyroxine Sodium…. 50 mcg (BP Specs.)|10 x 10's|131.76
39771|TAB|CO-VALTEC 160/25MG Tablet|Valsartan 160mg + Hydrochlorothiazide 25mg|28'S|808.05
39771|TAB|CO-VALTEC 160/25MG Tablet|Valsartan 160mg + Hydrochlorothiazide 25mg|14's|412.26
39770|TAB|CO-VALTEC 80/12.5MG Tablet|Valsartan 80mg + Hydrochlorothiazide 12.5mg|28'S|485.71
58688|TAB|CO-VALTEC 160/12.5MG Tablet|Valsartan 160mg + Hydrochlorothiazide12.5mg|28'S|771.55
58688|TAB|CO-VALTEC 160/12.5MG Tablet|Valsartan 160mg + Hydrochlorothiazide12.5mg|14's|388.32
39773|TAB|VALTEC 160 MG Tablet|VALSARTAN 160 MG|28'S|750.50
39773|TAB|VALTEC 160 MG Tablet|VALSARTAN 160 MG|14's|382.91
55899|TAB|VALTEC 40MG Tablet|VALSARTAN 40MG|28'S|268.80
55899|TAB|VALTEC 40MG Tablet|VALSARTAN 40MG|14's|137.14
39772|TAB|VALTEC 80 MG Tablet|VALSARTAN 80 MG|28'S|458.13
39772|TAB|VALTEC 80 MG Tablet|VALSARTAN 80 MG|14's|229.47
79922|TAB|VALTEC 320MG Tablet|Valsartan 320mg|28's|1276.37
55894|TAB|VALTEC AM 5/160MG Tablet|Amlodipine as besylate 5mg+Valsartan 160mg|14's|460.14
55894|TAB|VALTEC AM 5/160MG Tablet|Amlodipine as besylate 5mg+Valsartan 160mg|28'S|901.87
55895|TAB|VALTEC AM 10/160MG Tablet|Amlodipine as besylate 10mg+Valsartan 160mg|14's|539.93
55895|TAB|VALTEC AM 10/160MG Tablet|Amlodipine as besylate 10mg+Valsartan 160mg|28'S|1079.87
55896|TAB|VALTEC AM 5/80MG Tablet|Amlodipine as besylate 5mg+Valsartan 80mg|14's|321.83
55896|TAB|VALTEC AM 5/80MG Tablet|Amlodipine as besylate 5mg+Valsartan 80mg|28'S|630.78
76178|TAB|VALTEC AMH Tablet|Amlodipine 10mg + Valsartan160mg + Hydrochlorothiazide 12.5mg|28's|
76179|TAB|VALTEC AMH Tablet|Amlodipine 10mg + Valsartan 320mg + Hydrochlorothiazide 25mg|28's|
76180|TAB|VALTEC AMH Tablet|Amlodipine10mg + Valsartan 160mg+ Hydrochlorothiazide 25mg|28's|
76181|TAB|VALTEC AMH Tablet|Amlodipine 5mg +Valsartan 160mg + Hydrochlorothiazide 25mg|28's|
76016|TAB|VALTEC AMH Tablet|Amlodipine 5mg+Valsartan 160mg + Hydrochlorothiazide 12.5mg|28's|
41195|GSK|Ventolin Evohaler|Salbutamol sulphate 120.5mcg|200 doses|275.25
89274|GSK|Ventolin Injection0.5mg/ml|Salbutamol 0.5mg/ml|5's|130.40
13350|GSK|Ventolin respirator Solution|Salbutamol 0.5% w/v|20ml|48.17
6226|GSK|Ventolin expectorant|Salbutamol 1mg, Guaiphenesin 50mg/ 5ml|60ml|29.87
6226|GSK|Ventolin expectorant|Salbutamol 1mg, Guaiphenesin 50mg/ 5ml|120ml|57.44
287|GSK|Ventolin Syrup|Salbutamol 2mg/5ml|60ml|41.12
287|GSK|Ventolin Syrup|Salbutamol 2mg/5ml|120ml|77.53
17692|GSK|Ventolin SR. Tablet 4mg|Salbutamol 4mg|100's|238.21
10807|GSK|Ventolin SR. Tablet 8mg|Salbutamol 8mg|20's|62.27
286|GSK|Ventolin tab 2mg|Salbutamol 2mg|100's|145.53
1628|GSK|Ventolin tab 4mg|Salbutamol 4mg|120's|209.21
1628|GSK|Ventolin tab 4mg|Salbutamol 4mg|100's|173.80
83991|GSKC|Voltral EmulGel 1%|Diclofenac diethylamine 10mg/gm|20gm|151.85
83991|GSKC|Voltral EmulGel 1%|Diclofenac diethylamine 10mg/gm|50gm|349.78
83991|GSKC|Voltral EmulGel 1%|Diclofenac diethylamine 10mg/gm|10gm|83.51
89372|GSKC|Voltral EmulGel 2%|Diclofenac diethylamine 20mg/gm|30gm|316.38
89372|GSKC|Voltral EmulGel 2%|Diclofenac diethylamine 20mg/gm|50gm|525.49
89372|GSKC|Voltral EmulGel 2%|Diclofenac diethylamine 20mg/gm|40gm|420.93
"""
