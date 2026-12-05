// Component specification sheets — factual product data, shown when a part
// is clicked. No invented logos, no invented numbers.

export const SPECS = {
  chassis: {
    name: 'Supermicro CSE-747BTQ-R2K04B',
    rows: [
      ['FORM FACTOR', '4U rackmount / tower convertible'],
      ['DRIVE BAYS', '8× 3.5" hot-swap SAS3/SATA3'],
      ['EXPANSION', '11 full-height PCIe slots'],
      ['POWER', '2000W redundant Titanium'],
      ['BOARD SUPPORT', 'E-ATX (13.68" × 13")'],
      ['DEPTH', '648 mm'],
    ],
    note: 'Front bezel with latch, middle fan wall, rear PSU window over the slot row.',
  },
  motherboard: {
    name: 'Supermicro H13SSL-NT',
    rows: [
      ['SOCKET', 'AMD SP5 (LGA-6096)'],
      ['CPU', 'AMD EPYC 9004 series'],
      ['MEMORY', '12× DDR5-4800 RDIMM, up to 3 TB'],
      ['EXPANSION', '7× PCIe 5.0 slots'],
      ['NETWORK', '2× 10GbE + 1× GbE IPMI'],
      ['BMC', 'ASPEED AST2600'],
    ],
    note: 'Click the CPU, DIMMs or the GPU for their own sheets.',
  },
  cpu: {
    name: 'AMD EPYC 9354P',
    rows: [
      ['CORES / THREADS', '32 / 64'],
      ['BASE / BOOST', '3.25 / 3.8 GHz'],
      ['L3 CACHE', '256 MB'],
      ['TDP', '280 W'],
      ['SOCKET', 'SP5'],
      ['MEMORY', '12× DDR5 channels'],
    ],
    note: 'Zen 4, "Genoa". P SKU — one socket, no second CPU on this board.',
  },
  cooler: {
    name: 'SP5 passive heatsink',
    rows: [
      ['TYPE', '2U passive, aluminium fins'],
      ['MOUNTING', '4× spring-loaded posts'],
      ['AIRFLOW', 'front-to-rear, fan wall fed'],
    ],
    note: 'Noctua-free, fanless — the chassis middle fans do the moving.',
  },
  ram: {
    name: 'Micron 64GB DDR5-4800 ECC RDIMM',
    rows: [
      ['CAPACITY', '64 GB per module · ×12 = 768 GB'],
      ['TYPE', 'DDR5-4800 ECC Registered'],
      ['RANKS', '2Rx4'],
      ['PMIC', 'on-module'],
    ],
    note: 'Populated 12 slots across both banks for full 12-channel bandwidth.',
  },
  gpu: {
    name: 'NVIDIA RTX 6000 Ada Generation',
    rows: [
      ['VRAM', '48 GB GDDR6 ECC'],
      ['CUDA CORES', '18,176'],
      ['FORM FACTOR', 'dual-slot, blower'],
      ['DISPLAYS', '4× DisplayPort 1.4a'],
      ['BOARD POWER', '300 W'],
      ['BUS', 'PCIe 4.0 ×16'],
    ],
    note: 'Professional workstation accelerator — the inference engine of this room.',
  },
  nvme: {
    name: 'Samsung 990 PRO 2TB',
    rows: [
      ['FORM FACTOR', 'M.2 2280'],
      ['INTERFACE', 'PCIe 4.0 ×4, NVMe 2.0'],
      ['SEQ. READ', '7,450 MB/s'],
      ['SEQ. WRITE', '6,900 MB/s'],
    ],
    note: 'Boot + model cache tier.',
  },
  hdd: {
    name: 'Seagate Exos X24 24TB',
    rows: [
      ['CAPACITY', '24 TB · ×8 = 192 TB raw'],
      ['SPINDLE', '7200 RPM'],
      ['INTERFACE', 'SATA 6Gb/s'],
      ['CACHE', '512 MB'],
      ['WORKLOAD', '550 TB/year rated'],
    ],
    note: 'CMR enterprise drives in hot-swap trays.',
  },
  psu: {
    name: '2000W redundant Titanium PSU',
    rows: [
      ['RATING', 'Titanium (94%+ at 50% load)'],
      ['CONFIG', '2× 1000W, hot-swap'],
      ['INPUT', '200–240 V AC'],
    ],
    note: 'Fed by the rack PDU, which is fed by the APC UPS.',
  },
  switch: {
    name: 'MikroTik CRS317-1G-16S+RM',
    rows: [
      ['PORTS', '16× SFP+ 10G + 1× GigE'],
      ['SWITCH CHIP', 'Marvell 98DX8216'],
      ['COOLING', 'fanless, passive'],
      ['SOFTWARE', 'RouterOS / SwOS dual boot'],
    ],
    note: 'Dual-boot Cloud Router Switch, 1U.',
  },
  ups: {
    name: 'APC Smart-UPS SRT3000RMXLI',
    rows: [
      ['CAPACITY', '3000 VA / 2700 W'],
      ['TOPOLOGY', 'online double conversion'],
      ['FORM FACTOR', '2U rackmount'],
      ['OUTPUT', '200/208/220/230/240 V'],
    ],
    note: 'The reason a power cut does not end your inference run.',
  },
  monitor: {
    name: 'Dell UltraSharp U3223QE',
    rows: [
      ['PANEL', '31.5" IPS Black, 3840×2160'],
      ['REFRESH', '60 Hz'],
      ['HUB', 'USB-C 90 W, RJ45, USB-A'],
      ['STAND', 'height/tilt/swivel/pivot'],
    ],
    note: 'The administration console — the chat UI on it is real and live.',
  },
  rack: {
    name: '18U server cabinet',
    rows: [
      ['UNITS', '18U (800 mm) of rail space'],
      ['WIDTH', '600 mm enclosure'],
      ['COOLING', '2× top exhaust fans'],
      ['POWER', 'vertical 8× C13 PDU'],
    ],
    note: 'Perforated front door, open rear service gap, cage-nut rails.',
  },
};
