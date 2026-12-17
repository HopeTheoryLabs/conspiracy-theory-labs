/**
 * Stable places to read a source, checked live on 17 December 2026.
 * A source with no confident, verified page is left out and stays plain text.
 */
export const SOURCE_LINKS: Record<string, string> = {
  'AARO historical report, 2024':
    'https://www.aaro.mil/Portals/136/PDFs/AARO_Historical_Record_Report_Vol_1_2024.pdf',
  'Ammianus Marcellinus, Res Gestae 22':
    'https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Ammian/22*.html',
  'Belmont Report, 1979':
    'https://www.hhs.gov/ohrp/regulations-and-policy/belmont-report/read-the-belmont-report/index.html',
  'Bilderberg Meeting official attendee lists':
    'https://www.bilderbergmeetings.org/meetings/meeting-2025/participants-2025',
  'Bostrom, Philosophical Quarterly, 2003': 'https://doi.org/10.1111/1467-9213.00309',
  'Buck v Bell, 274 US 200, 1927': 'https://www.law.cornell.edu/supremecourt/text/274/200',
  'Church Committee reports, 1975':
    'https://www.intelligence.senate.gov/resources/intelligence-related-commissions',
  'Cochrane review, 2015':
    'https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858.CD010856.pub2/full',
  'Congressional hearing records, 2023':
    'https://docs.house.gov/Committee/Calendar/ByEvent.aspx?EventID=116282',
  'Federal Reserve Act, 1913, and published records':
    'https://www.federalreserve.gov/aboutthefed/fract.htm',
  'FEMA Building Performance Study, 2002':
    'https://www.govinfo.gov/app/details/GOVPUB-FEM1-PURL-LPS18973',
  'Frazer, Folklore in the Old Testament, 1918':
    'https://archive.org/details/folkloreinoldtes01fraz_0',
  'Gilgamesh, Tablet XI': 'https://cdli.ox.ac.uk/wiki/doku.php?id=the_flood_tablet',
  'Guardian and New York Times reporting, March 2018':
    'https://www.theguardian.com/news/2018/mar/17/cambridge-analytica-facebook-influence-us-election',
  'Herodotus, Histories, Book 2':
    'https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.01.0126:book=2',
  'HSCA Report, 1979': 'https://www.archives.gov/research/jfk/select-committee-report/',
  'Hviid et al., Annals of Internal Medicine, 2019':
    'https://pubmed.ncbi.nlm.nih.gov/30831578/',
  'ICNIRP exposure guidelines, 2020':
    'https://www.icnirp.org/en/publications/article/rf-guidelines-2020.html',
  'Josephus, Antiquities 18':
    'https://www.perseus.tufts.edu/hopper/text?doc=Perseus%3Atext%3A1999.01.0146%3Abook%3D18%3Awhiston+chapter%3D1%3Awhiston+section%3D1',
  'Marshall, Mohenjo-daro and the Indus Civilization, 1931':
    'https://archive.org/details/in.gov.ignca.14985',
  'National Research Council review, 1982': 'https://www.nationalacademies.org/publications/10264',
  'NIST NCSTAR 1-9, 2008':
    'https://www.nist.gov/publications/structural-fire-response-and-probable-collapse-sequence-world-trade-center-building-7',
  'NSA Gulf of Tonkin declassification, 2005':
    'https://www.nsa.gov/Helpful-Links/NSA-FOIA/Declassification-Transparency-Initiatives/Historical-Releases/Gulf-of-Tonkin/',
  'ODNI preliminary assessment, 2021':
    'https://www.odni.gov/files/ODNI/documents/assessments/Prelimary-Assessment-UAP-20210625.pdf',
  'Operation Northwoods memo, declassified 1997': 'https://catalog.archives.gov/id/305036',
  'PCLOB report, 2014':
    'https://documents.pclob.gov/prod/Documents/OversightReport/ec542143-1079-424a-84b3-acc354698560/215-Report_on_the_Telephone_Records_Program.pdf',
  'Plato, Timaeus 24e-25d; Critias':
    'https://www.perseus.tufts.edu/hopper/text?doc=Perseus%3Atext%3A1999.01.0180%3Atext%3DTim.%3Asection%3D24e',
  'Plutarch, Caesar 49':
    'https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Plutarch/Lives/Caesar*.html',
  'Presidential Commission report on Guatemala, 2011':
    'https://bioethicsarchive.georgetown.edu/pcsbi/node/654.html',
  'Quran 4:157': 'https://quran.com/4/157',
  'Reverby, Examining Tuskegee, 2009':
    'https://archive.org/details/examiningtuskege0000reve',
  'Rockefeller Commission report, 1975':
    'https://www.fordlibrarymuseum.gov/digital-research-room/topic-guides/rockefeller-commission-report-june-1975',
  'Snowden documents, Guardian and Washington Post, 2013':
    'https://www.theguardian.com/world/2013/jun/06/us-tech-giants-nsa-data',
  'Surviving MKUltra documents, 1977 release':
    'https://www.cia.gov/readingroom/search/site/MKULTRA',
  'Tacitus, Annals 15.44':
    'https://www.perseus.tufts.edu/hopper/text?doc=Perseus%3Atext%3A1999.02.0078%3Abook%3D15%3Achapter%3D44',
  'UK ICO investigation reports':
    'https://ico.org.uk/media2/migrated/2260271/investigation-into-the-use-of-data-analytics-in-political-campaigns-final-20181105.pdf',
  'US FTC order, 2019':
    'https://www.ftc.gov/system/files/documents/cases/182_3109_facebook_order_filed_7-24-19.pdf',
  'US NTP monograph, 2024':
    'https://ntp.niehs.nih.gov/research/assessments/noncancer/completed/fluoride',
  'US ODNI assessment, 2023':
    'https://www.odni.gov/files/ODNI/documents/assessments/Report-on-Potential-Links-Between-the-Wuhan-Institute-of-Virology-and-the-Origins-of-COVID-19-20230623.pdf',
  'USA Freedom Act, 2015': 'https://www.congress.gov/114/plaws/publ23/PLAW-114publ23.htm',
  'Wakefield et al., The Lancet, 1998, retracted 2010':
    'https://pubmed.ncbi.nlm.nih.gov/9500320/',
  'Warren Commission Report, 1964':
    'https://www.archives.gov/research/jfk/warren-commission-report',
  'WHO IARC Monograph 102, 2011':
    'https://publications.iarc.who.int/Book-And-Report-Series/Iarc-Monographs-On-The-Identification-Of-Carcinogenic-Hazards-To-Humans/Non-ionizing-Radiation-Part-2-Radiofrequency-Electromagnetic-Fields-2013',
  'WHO-convened joint study, 2021':
    'https://www.who.int/publications/i/item/who-convened-global-study-of-origins-of-sars-cov-2-china-part',
  'Yale Beinecke Library scans of the manuscript':
    'https://beinecke.library.yale.edu/beinecke/collections/beinecke-cipher-voynich-manuscript',
};
