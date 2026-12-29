/**
 * Every country with a calling code. One line each: region, calling code, what
 * the national number starts with at home but not from abroad ("-" for
 * nothing), currency, and the starts that tell it from others with its code.
 * The first of those sharing a code has none, and gets whatever is left.
 */
const table = `
AD 376 - EUR
AE 971 0 AED
AF 93 0 AFN
AG 1 - XCD 268
AI 1 - XCD 264
AL 355 0 ALL
AM 374 0 AMD
AO 244 - AOA
AR 54 0 ARS
AS 1 - USD 684
AT 43 0 EUR
AU 61 0 AUD
AW 297 - AWG
AX 358 0 EUR 18
AZ 994 0 AZN
BA 387 0 BAM
BB 1 - BBD 246
BD 880 0 BDT
BE 32 0 EUR
BF 226 - XOF
BG 359 0 EUR
BH 973 - BHD
BI 257 - BIF
BJ 229 - XOF
BL 590 0 EUR 59027
BM 1 - BMD 441
BN 673 - BND
BO 591 0 BOB
BQ 599 - USD 3,4,7
BR 55 0 BRL
BS 1 - BSD 242
BT 975 - BTN
BW 267 - BWP
BY 375 0 BYN
BZ 501 - BZD
CA 1 - CAD 204,226,236,249,250,257,263,289,306,343,354,365,367,368,382,403,416,418,428,431,437,438,450,460,468,474,506,514,519,548,579,581,584,587,604,613,639,647,672,683,705,709,742,753,778,780,782,807,819,825,867,873,879,902,905,942
CC 61 0 AUD 89162
CD 243 0 CDF
CF 236 - XAF
CG 242 - XAF
CH 41 0 CHF
CI 225 - XOF
CK 682 - NZD
CL 56 - CLP
CM 237 - XAF
CN 86 0 CNY
CO 57 0 COP
CR 506 - CRC
CU 53 0 CUP
CV 238 - CVE
CW 599 - XCG
CX 61 0 AUD 89164
CY 357 - EUR
CZ 420 - CZK
DE 49 0 EUR
DJ 253 - DJF
DK 45 - DKK
DM 1 - XCD 767
DO 1 - DOP 809,829,849
DZ 213 0 DZD
EC 593 0 USD
EE 372 - EUR
EG 20 0 EGP
EH 212 0 MAD 5288,5289
ER 291 0 ERN
ES 34 - EUR
ET 251 0 ETB
FI 358 0 EUR
FJ 679 - FJD
FK 500 - FKP
FM 691 - USD
FO 298 - DKK
FR 33 0 EUR
GA 241 0 XAF
GB 44 0 GBP
GD 1 - XCD 473
GE 995 0 GEL
GF 594 0 EUR
GG 44 0 GBP 1481,7781,7839,79111,79117
GH 233 0 GHS
GI 350 - GIP
GL 299 - DKK
GM 220 - GMD
GN 224 - GNF
GP 590 0 EUR
GQ 240 - XAF
GR 30 - EUR
GT 502 - GTQ
GU 1 - USD 671
GW 245 - XOF
GY 592 - GYD
HK 852 - HKD
HN 504 - HNL
HR 385 0 EUR
HT 509 - HTG
HU 36 06 HUF
ID 62 0 IDR
IE 353 0 EUR
IL 972 0 ILS
IM 44 0 GBP 1624,7524,7624,7924
IN 91 0 INR
IO 246 - USD
IQ 964 0 IQD
IR 98 0 IRR
IS 354 - ISK
IT 39 - EUR
JE 44 0 GBP 1534,7509,77003,77007,77008,7797,7829,7937
JM 1 - JMD 658,876
JO 962 0 JOD
JP 81 0 JPY
KE 254 0 KES
KG 996 0 KGS
KH 855 0 KHR
KI 686 - AUD
KM 269 - KMF
KN 1 - XCD 869
KP 850 0 KPW
KR 82 0 KRW
KW 965 - KWD
KY 1 - KYD 345
KZ 7 - KZT 6,7
LA 856 0 LAK
LB 961 0 LBP
LC 1 - XCD 758
LI 423 0 CHF
LK 94 0 LKR
LR 231 0 LRD
LS 266 - LSL
LT 370 0 EUR
LU 352 - EUR
LV 371 - EUR
LY 218 0 LYD
MA 212 0 MAD
MC 377 0 EUR
MD 373 0 MDL
ME 382 0 EUR
MF 590 0 EUR 59051,59087
MG 261 0 MGA
MH 692 - USD
MK 389 0 MKD
ML 223 - XOF
MM 95 0 MMK
MN 976 0 MNT
MO 853 - MOP
MP 1 - USD 670
MQ 596 0 EUR
MR 222 - MRU
MS 1 - XCD 664
MT 356 - EUR
MU 230 - MUR
MV 960 - MVR
MW 265 0 MWK
MX 52 - MXN
MY 60 0 MYR
MZ 258 - MZN
NA 264 0 NAD
NC 687 - XPF
NE 227 - XOF
NF 672 - AUD
NG 234 0 NGN
NI 505 - NIO
NL 31 0 EUR
NO 47 - NOK
NP 977 0 NPR
NR 674 - AUD
NU 683 - NZD
NZ 64 0 NZD
OM 968 - OMR
PA 507 - PAB
PE 51 0 PEN
PF 689 - XPF
PG 675 - PGK
PH 63 0 PHP
PK 92 0 PKR
PL 48 - PLN
PM 508 0 EUR
PR 1 - USD 787,939
PS 970 0 ILS
PT 351 - EUR
PW 680 - USD
PY 595 0 PYG
QA 974 - QAR
RE 262 0 EUR
RO 40 0 RON
RS 381 0 RSD
RU 7 - RUB
RW 250 0 RWF
SA 966 0 SAR
SB 677 - SBD
SC 248 - SCR
SD 249 0 SDG
SE 46 0 SEK
SG 65 - SGD
SH 290 - SHP
SI 386 0 EUR
SJ 47 - NOK 79
SK 421 0 EUR
SL 232 0 SLE
SM 378 - EUR
SN 221 - XOF
SO 252 0 SOS
SR 597 - SRD
SS 211 0 SSP
ST 239 - STN
SV 503 - USD
SX 1 - XCG 721
SY 963 0 SYP
SZ 268 - SZL
TA 290 - SHP 8
TC 1 - USD 649
TD 235 - XAF
TG 228 - XOF
TH 66 0 THB
TJ 992 - TJS
TK 690 - NZD
TL 670 - USD
TM 993 - TMT
TN 216 - TND
TO 676 - TOP
TR 90 0 TRY
TT 1 - TTD 868
TV 688 - AUD
TW 886 0 TWD
TZ 255 0 TZS
UA 380 0 UAH
UG 256 0 UGX
US 1 - USD
UY 598 0 UYU
UZ 998 - UZS
VA 39 - EUR 06698
VC 1 - XCD 784
VE 58 0 VES
VG 1 - USD 284
VI 1 - USD 340
VN 84 0 VND
VU 678 - VUV
WF 681 - XPF
WS 685 - WST
XK 383 0 EUR
YE 967 0 YER
YT 262 0 EUR 269,639
ZA 27 0 ZAR
ZM 260 0 ZMW
ZW 263 0 ZWG
`

export type Country = {
  /** Two letters, such as "GH". */
  region: string
  name: string
  /** Without the "+". */
  code: string
  /** What goes when the country code comes before it. */
  trunk: string
  currency: string
  /** Which numbers are its own, when it isn't the first with its code. */
  starts: readonly string[]
}

const names = new Intl.DisplayNames('en', { type: 'region' })

/** By name. */
export const countries: readonly Country[] = table
  .trim()
  .split('\n')
  .map((line) => {
    const [region = '', code = '', trunk = '', currency = '', starts] =
      line.split(' ')
    return {
      region,
      code,
      currency,
      name: names.of(region) ?? region,
      trunk: trunk === '-' ? '' : trunk,
      starts: starts?.split(',') ?? [],
    }
  })
  .toSorted((a, b) => a.name.localeCompare(b.name))

export const countryOf = (region: string) =>
  countries.find((one) => one.region === region)
