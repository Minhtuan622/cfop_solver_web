// Dữ liệu sinh bởi scripts/wr-reconstructions (xem README cùng thư mục). Đừng sửa tay.
// Scramble: dữ liệu scramble chính thức của WCA (export kết quả) hoặc reco.nz; lời giải: reco.nz (cộng đồng dựng lại từ video).
import type { WrEntry } from "./wrReconstructions";

export const WR_RECONSTRUCTIONS: readonly WrEntry[] = [
  {
    "eventId": "333",
    "kind": "single",
    "valueCs": 251,
    "holder": {
      "name": "Xuanyi Geng (耿暄一)",
      "wcaId": "2023GENG02"
    },
    "competition": {
      "id": "GuangzhouGrandOpen2026",
      "name": "Guangzhou Grand Open 2026",
      "date": "2026-10-05"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 251,
        "scramble": "B2 D2 B2 D R2 U' F2 D' U' B' D2 B2 U2 R2 D F D' F2 R",
        "scrambleSource": "reco",
        "solution": "x' z' // inspection\nU' r' R2 U' R2' D' R2 U R' U' D' // xxcross\nR' U' R // 3rd pair\nL' U' L // 4th pair/ZBLS\nR' U R U R' U2' R U R D R' U2 R D' R' // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14240",
          "by": "Stewy",
          "videoId": "Ki9EeaF4MLI"
        }
      }
    ]
  },
  {
    "eventId": "333fm",
    "kind": "single",
    "valueCs": 16,
    "holder": {
      "name": "Sebastiano Tronto",
      "wcaId": "2011TRON02"
    },
    "competition": {
      "id": "FMC2019",
      "name": "FMC 2019",
      "date": "2019-06-15"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 16,
        "scramble": "R' U' F D2 L2 F R2 U2 R2 B D2 L B2 D' B2 L' R' B D2 B U2 L U2 R' U' F",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333fm",
    "kind": "single",
    "valueCs": 16,
    "holder": {
      "name": "Riccardo Raciti",
      "wcaId": "2016RACI03"
    },
    "competition": {
      "id": "FMCItaly2026",
      "name": "FMC Italy 2026",
      "date": "2026-11-21"
    },
    "attempts": [
      {
        "n": 3,
        "timeCs": 16,
        "scramble": "R' U' F L2 D' L2 B2 L2 D2 L2 F' R2 B U2 D L D' F' D L R' F2 D' R' U' F",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333fm",
    "kind": "single",
    "valueCs": 16,
    "holder": {
      "name": "Aedan Bryant",
      "wcaId": "2017BRYA06"
    },
    "competition": {
      "id": "AshfieldSummerChallenge2024",
      "name": "Ashfield Summer Challenge 2024",
      "date": "2024-06-23"
    },
    "attempts": [
      {
        "n": 2,
        "timeCs": 16,
        "scramble": "R' U' F L F' R2 F2 L' R' D2 R2 B R' F' D B L2 D2 B2 D2 R' U' F",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333fm",
    "kind": "single",
    "valueCs": 16,
    "holder": {
      "name": "Levi Gibson",
      "wcaId": "2018GIBS04"
    },
    "competition": {
      "id": "AshfieldSummerChallenge2024",
      "name": "Ashfield Summer Challenge 2024",
      "date": "2024-06-23"
    },
    "attempts": [
      {
        "n": 2,
        "timeCs": 16,
        "scramble": "R' U' F L F' R2 F2 L' R' D2 R2 B R' F' D B L2 D2 B2 D2 R' U' F",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333fm",
    "kind": "single",
    "valueCs": 16,
    "holder": {
      "name": "Jacob Sherwen Brown",
      "wcaId": "2022BROW01"
    },
    "competition": {
      "id": "RubiksUKChampionshipFMC2024",
      "name": "Rubik's UK Championship FMC 2024",
      "date": "2024-10-26"
    },
    "attempts": [
      {
        "n": 3,
        "timeCs": 16,
        "scramble": "R' U' F U F R F' L' R' F2 R' U2 F2 R D2 B U L2 U R D U2 R' U' F",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333oh",
    "kind": "single",
    "valueCs": 562,
    "holder": {
      "name": "Patrick Ponce",
      "wcaId": "2012PONC02"
    },
    "competition": {
      "id": "MidAtlanticChampionship2026",
      "name": "Mid-Atlantic Speedcubing Championship 2026",
      "date": "2026-08-14"
    },
    "attempts": [
      {
        "n": 3,
        "timeCs": 562,
        "scramble": "L2 D2 L2 U B2 U F2 D F2 U2 B2 L2 U2 R' B U F L B2 R D' U2",
        "scrambleSource": "reco",
        "solution": "x' z' // inspection\nR U' R U R R // cross\nz R' U' R R U R' // 1st pair\nU' U' z U' R' U // 2nd pair\nz' y R' R R' U2' R U R' U' R // 3rd pair\ny' U R' U2' R // 4th pair\nU R' R U' U' r' U' R U' R' U2 r // OLL(CP)\nU // AUF",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14058",
          "by": "kyh",
          "videoId": "wQGJbA1nJAM"
        }
      }
    ]
  },
  {
    "eventId": "444",
    "kind": "single",
    "valueCs": 1518,
    "holder": {
      "name": "Tymon Kolasiński",
      "wcaId": "2016KOLA02"
    },
    "competition": {
      "id": "SpanishChampionship2025",
      "name": "Spanish Championship 2025",
      "date": "2025-12-06"
    },
    "attempts": [
      {
        "n": 4,
        "timeCs": 1518,
        "scramble": "D2 F2 U B D' B L' B D' F2 R2 B L2 B' R2 F L2 R2 F2 D Uw2 F U Rw2 D' R2 Uw2 D' Fw2 L2 D Fw2 U' Rw D Fw2 R B' F' R Fw Uw' B' Rw2 B2 U2",
        "scrambleSource": "wca",
        "solution": "z // inspection\nD' B' U2 l' U' l2 // yellow\nR' u U r U2' r' // white\nz' x' R U r' D' // WR\nL' U2 // WB\nL U r' 2L' U // WO\nL 3r r' U r U' 3r r U r // red\nr2 U2' r2' // blue\nU' r U' r' // orange/green\nx' z' u' U R U' R' u D' L u D // WG\nR U' R' 3d' R U' R' U d' // YB/RG/OB\nU L' U L d R U' R' d' // YR/YO\nU L' U L U' d R U' R' u' // YG/OG/RB\nR U R' L' U L // 1st pair\ny U' R' U R2 // 2nd pair\nU R' y' U' R' U R // 3rd pair\nU' F U R U' R2' F' R // 4th pair/ZBLS\nU' U' U' R' U' R U' R' U R U' R2' D' R U R' D R U R U' // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/12343",
          "by": "Stewy",
          "videoId": "P0N-Go5G83M"
        }
      }
    ]
  },
  {
    "eventId": "444bf",
    "kind": "single",
    "valueCs": 5196,
    "holder": {
      "name": "Stanley Chapel",
      "wcaId": "2016CHAP04"
    },
    "competition": {
      "id": "4BLDinaMadisonHall2023",
      "name": "4BLD in a Madison Hall 2023",
      "date": "2023-01-28"
    },
    "attempts": [
      {
        "n": 3,
        "timeCs": 5196,
        "scramble": "D' R' D2 F2 R2 B' D2 F' R2 B' L2 B D R' F' U' R2 B U2 R2 Uw2 R Fw2 F' U2 L' Fw2 F2 Uw2 U2 D2 R Uw F Uw2 B2 Uw' L' Fw D' U' Fw' D2 Fw' Uw2 z' y2",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "555",
    "kind": "single",
    "valueCs": 2949,
    "holder": {
      "name": "Tymon Kolasiński",
      "wcaId": "2016KOLA02"
    },
    "competition": {
      "id": "AllRoundersKatowiceI2026",
      "name": "All Rounders Katowice I 2026",
      "date": "2026-05-01"
    },
    "attempts": [
      {
        "n": 2,
        "timeCs": 2949,
        "scramble": "Dw2 L' Rw2 Fw' B Lw Rw Dw2 L Uw Bw' Uw Dw2 Fw' B F' Bw2 D2 Bw L2 R B2 D' Bw2 Rw2 F L2 Uw2 Lw F' Bw2 B R Lw' B F2 Bw' Uw Fw' Uw2 Fw2 D' Rw' Bw2 U' R' F' Rw2 Dw' D F2 R' L2 Fw Bw2 Uw2 U R Rw Uw",
        "scrambleSource": "wca",
        "solution": "D2 U r' 3d' r' F' u' 3u d D' 3r // yellow\nU' r' U r U x' u' r U' r' z x' U U r2 D 3r2' x z' U' l' U2 l // white\nz' x 4r' 3r' U' x 4r' U r2' F // WB\n4r U' 3r' 4r' D' // WR\nx' R U r F' // WO\nr' U2' r U 4r2' U' 4r r' U2' r U' r' // green\n4r' U 4r U r' U' r 4r2' r2 U' r2' 4r2 U' U U' 4r' U 4r' r U r U2' r2' // red\n4r U2' r' U r U' 4r' U' r U' r' U r U2' r' // orange/blue\nx' y' x' R2' R U' R' u 3u R U' R' 2-3d R U R U' R2' // WO\nU' L' U L R U' R' U' 3d // YO\n4d' L' U L d // YR\nL' U L U' d // OG\nL' U L u 3u // RG\nR U' R2' U' R y' F R' F' R d R' F R F' R U' R' d' // RB\nF R' F' R 3u' R' F R F' R U' R' 3u // YG/OB\ny U' R' U R // 1st pair\nU' L U L' U L U' L' // 2nd pair\ny' U' R U R2' U' R // 3rd pair\nU F R' F' R U' R U' R' U R U' R' // 4th pair/ZBLS\nU U' U' R2' F R U R U' R' F' R U' R' U' R U R' U R // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/13536",
          "by": "Stewy",
          "videoId": "y7yU5cJuR0I"
        }
      }
    ]
  },
  {
    "eventId": "555bf",
    "kind": "single",
    "valueCs": 11859,
    "holder": {
      "name": "Stanley Chapel",
      "wcaId": "2016CHAP04"
    },
    "competition": {
      "id": "MultiMayhemVA2026",
      "name": "Multi Mayhem VA 2026",
      "date": "2026-01-02"
    },
    "attempts": [
      {
        "n": 3,
        "timeCs": 11859,
        "scramble": "L F' R B U2 L' Dw F' Lw2 U' R2 Rw Fw Lw Dw' Fw2 U' R' Lw' F' R B2 Lw Bw Uw' U L F2 Lw Dw B R' Lw' D Uw' Dw F L2 B Dw2 F' B' Dw2 B2 Fw' Lw D' B2 Rw' L' Dw D Rw Lw2 L' Dw2 Bw' Rw' D' 3Uw",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "777",
    "kind": "single",
    "valueCs": 8747,
    "holder": {
      "name": "Timofei Tarasenko",
      "wcaId": "2019TARA09"
    },
    "competition": {
      "id": "BeijingAutumnRivalry2026",
      "name": "Beijing Autumn Rivalry 2026",
      "date": "2026-10-01"
    },
    "attempts": [
      {
        "n": 2,
        "timeCs": 8747,
        "scramble": "U2 Bw L Dw F2 3Rw2 D2 R2 B Fw2 3Fw2 Bw2 3Rw' Fw B2 U2 D2 Lw' Fw2 Uw Rw 3Lw' 3Rw2 D U' Lw 3Fw' R' U2 Bw' L' B U 3Uw2 F2 3Dw' Bw 3Lw 3Bw' Lw2 B2 L' U 3Bw2 3Uw' Dw2 F2 U2 B Bw Lw Dw 3Dw2 R Uw Rw' L2 Fw2 Lw Rw2 Uw' U Fw 3Uw' D2 3Bw Rw Fw' F' Uw' 3Bw2 3Dw' D' Fw2 3Fw' 3Uw' Rw2 U L2 3Fw2 3Lw' F' 3Bw2 3Fw D B 3Bw2 U R2 3Fw Uw' Dw Lw Fw2 Lw' Fw2 3Uw Dw R' Uw",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "clock",
    "kind": "single",
    "valueCs": 153,
    "holder": {
      "name": "Lachlan Gibson",
      "wcaId": "2022GIBS04"
    },
    "competition": {
      "id": "HastyHastings2025",
      "name": "Hasty Hastings 2025",
      "date": "2025-09-27"
    },
    "attempts": [
      {
        "n": 4,
        "timeCs": 153,
        "scramble": "UR3- DR4- DL3+ UL6+ U1+ R1- D5+ L2- ALL6+ y2 U3- R1- D1- L3- ALL5-",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333",
    "kind": "average",
    "valueCs": 351,
    "holder": {
      "name": "Yiheng Wang (王艺衡)",
      "wcaId": "2019WANY36"
    },
    "competition": {
      "id": "HefeiCubingLeague3x3III2026",
      "name": "Hefei Cubing League 3x3 III 2026",
      "date": "2026-06-17"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 368,
        "scramble": "R2 U' R2 B2 U' L2 D F2 L2 D L' D2 B D' U' R' D2 U2 B' D R2 U'",
        "scrambleSource": "reco",
        "solution": "z2 // inspection\nD' U R' D2 R U' L U L' U' D // xcross\nU' f R' f' // 2nd pair\nU L' U' L // 3rd pair\nU R U' R' y' U R' U' R // 4th pair\nU2' r U R' U' r' R U R U' R' // OLL\nU2' F R U' R' U' R U R' F' R U R' U' R' F R F' U // PLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/13440",
          "by": "Stewy",
          "videoId": "15qHa6UCimo"
        }
      },
      {
        "n": 2,
        "timeCs": 461,
        "scramble": "U2 B2 F2 U F2 D2 R2 U F2 U F' L' D2 B2 R' B D L2 D2 L2 U2",
        "scrambleSource": "reco",
        "solution": "z2 y // inspection\nD' U R B' U' D R' U2 L U' L' U D' // xcross\nR U' R2' // 2nd pair\nU R L' U L // 3rd pair\nU' R' U2' R y U' R U R' // 4th pair\nR U2' R' U' R U' R' U' F' r U R' U' r' F R // OLL\nU' R U R' U' R' F R2 U' R' U' R U R' F' U // PLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/13441",
          "by": "Stewy",
          "videoId": "15qHa6UCimo"
        }
      },
      {
        "n": 3,
        "timeCs": 339,
        "scramble": "U B2 D L2 B2 F2 U' B2 F2 R2 F' D' R' B2 R' B' U F' L2 B U'",
        "scrambleSource": "reco",
        "solution": "y' // inspection\nU' R U2' L D' L // cross\nU' R' U R2 // 1st pair\nU R' U L U L' // 2nd pair\ny' U R' U' R // 3rd pair\nF' U' F // 4th pair\nU' R U R' U R U2 R' // OLL\nU' D' R U R' U' D R2 U' R U' R' U R' U R2 U2' // PLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/13442",
          "by": "Stewy",
          "videoId": "15qHa6UCimo"
        }
      },
      {
        "n": 4,
        "timeCs": 341,
        "scramble": "L2 F2 D' U' R2 F2 U R2 D U' L D2 R' B L' U2 L2 R D2 F'",
        "scrambleSource": "reco",
        "solution": "x' z' // inspection\nD U r' R' U' R2 D L' D // xcross\nR U' R' U R U' R' // 2nd pair\nL U y' U R U R' U' R' F' R // 3rd/4th pairs\nU' r' U2' R U R' U // OLL\nF' r F L' U' L U L F' L2' U L U' // PLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/13443",
          "by": "Stewy",
          "videoId": "15qHa6UCimo"
        }
      },
      {
        "n": 5,
        "timeCs": 345,
        "scramble": "F2 R2 D U2 B2 D L2 U' R2 U F R' F2 U' R2 D2 R F' L' F' U'",
        "scrambleSource": "reco",
        "solution": "z2 // inspection\nD' L R D R' U D // cross\nL' U L // 1st pair\nR' F R F' R' F R F' // 2nd pair\ny R R' R U R2' U' // 3rd pair\nF R F' U2' R U R' // 4th pair\nU2' R U R' U' R' F R F' // OLL(CP)\nM2' U2 M2' U M2' U2 M2' // EPLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/13444",
          "by": "Stewy",
          "videoId": "15qHa6UCimo"
        }
      }
    ]
  },
  {
    "eventId": "333fm",
    "kind": "average",
    "valueCs": 1900,
    "holder": {
      "name": "Brian Johnson",
      "wcaId": "2013JOHN10"
    },
    "competition": {
      "id": "EvanstonFMCSpring2026",
      "name": "Evanston FMC Spring 2026",
      "date": "2026-05-02"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 17,
        "scramble": "R' U' F D2 F D' R2 B2 L2 B2 U' L2 B2 R2 F2 L R' B U L R' U2 R' U' F",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 18,
        "scramble": "R' U' F U2 B F' U2 B2 F D2 B R2 D' F L' D F2 D' B' R B2 R' U2 R' U' F",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 22,
        "scramble": "R' U' F D2 R F' B2 L' R2 U2 R2 F2 L' B2 R2 F U' F2 R B2 F R' D' R' U' F",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333ft",
    "kind": "average",
    "valueCs": 1990,
    "holder": {
      "name": "Lim Hung (林弘)",
      "wcaId": "2016HUNG08"
    },
    "competition": {
      "id": "Medan10thAnniversary2019",
      "name": "Medan 10th Anniversary 2019",
      "date": "2019-12-21"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 1788,
        "scramble": "U L' F2 U' R L U F' L2 B D2 R2 L B2 U2 F2 D2 R2",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 3612,
        "scramble": "L' B2 D F' B2 L2 D L' F L2 D F2 U2 L2 U R2 F2 L2 U' L2",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 1898,
        "scramble": "D2 L B U' B' U F' L' B' R2 U2 F2 D' F2 U2 B2 D' R2 F2 R2",
        "scrambleSource": "wca"
      },
      {
        "n": 4,
        "timeCs": 2101,
        "scramble": "R2 D L2 U B2 L2 F2 D2 B R F2 R2 B R2 F' D2 L U F",
        "scrambleSource": "wca"
      },
      {
        "n": 5,
        "timeCs": 1972,
        "scramble": "L2 B2 D2 R2 B L2 R2 B' L2 U' B' U2 L' F U R' B2 D B2 L",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "333oh",
    "kind": "average",
    "valueCs": 699,
    "holder": {
      "name": "Zhen Chen (陈震)",
      "wcaId": "2023CHEN30"
    },
    "competition": {
      "id": "WuhuOpen2026",
      "name": "Wuhu Open 2026",
      "date": "2026-07-25"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 727,
        "scramble": "B2 F2 L2 D' U2 R2 F2 U B D U' L2 D R U F L' B R",
        "scrambleSource": "wca",
        "solution": "x z // inspection\nD' r' F // pseudo xcross\nU R2 U' U' R' U R2 U' R' // 2nd pair\ny U' R2 U' U' R U2 R' U y' R' U' R // 3rd pair\ny R' U' U' R U R' U' U' R // 4th pair\nF U R U' R' F' // EO\nU' R U R' z U' z' U' U' R U' R' U' R U' R' z U z' U // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14026",
          "by": "Stewy",
          "videoId": "dlR25UI7c8s"
        }
      },
      {
        "n": 2,
        "timeCs": 707,
        "scramble": "U' L2 D2 U F2 D U L U2 F R2 B F' R' U' R U' R2",
        "scrambleSource": "wca",
        "solution": "z2 y // inspection\nR' D' R D F' D R' // cross\nU R U2 R' U' U' R U' R' // 1st pair\nU2 y' y' R' U' R U' R' U' R // 2nd pair\nR U R' U' F U F' // 3rd pair\nR U2 R' U' R U2 R' // 4th pair\nU U' U' F R U R' U' F' // EO\nR U R' U R U2 R' U' // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14027",
          "by": "Stewy",
          "videoId": "dlR25UI7c8s"
        }
      },
      {
        "n": 3,
        "timeCs": 612,
        "scramble": "R2 B2 U2 L2 U B2 D2 F2 D' R2 F L2 D2 R D2 R U L' U' R'",
        "scrambleSource": "wca",
        "solution": "x2 y // inspection\nR U' F' F' U' R' U R2 // xcross\nU' R' U' U' R U R' U' R // 2nd pair\ny' U' y' R' F R F' R' U' R // 3rd pair\ny' R' U' R U' R f' U' f // 4th pair/ZBLS\nU' U' U' F' r U R' U' r' F R // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14028",
          "by": "Stewy",
          "videoId": "dlR25UI7c8s"
        }
      },
      {
        "n": 4,
        "timeCs": 948,
        "scramble": "R2 F2 D F2 U2 B2 D B2 F2 U B' R F' R2 D' R2 B2 R U'",
        "scrambleSource": "wca",
        "solution": "x' z' // inspection\nr' R D D F' D' R' F' U' F R' F R U' R' F R F R' F' // xxcross\nU' R' U R U y' y' R' U R // 3rd pair\nU' y' R U' R' U R U' R' // 4th pair\nU' F R' F' R U R U' R' // EO\nR' U' R U R U R' U' R' U R U R U' R' U' // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14029",
          "by": "Stewy",
          "videoId": "dlR25UI7c8s"
        }
      },
      {
        "n": 5,
        "timeCs": 664,
        "scramble": "U2 L D2 L F2 D2 F2 L' U2 F' L U2 L' D' L' R2 B R' D",
        "scrambleSource": "wca",
        "solution": "x2 // inspection\nD F z U z' F' R D' R2 // cross\nU' R' // 1st pair\nU y' y' R' U' R // 2nd pair\nU y' R' U' U' R U R' U' R // 3rd pair\ny' R' U' U' R U R' U' R // 4th pair\nF U R U' R' F' U' R' U' U' R U R' U R // OLL(CP)\nU z U' R U' R' U' R' U' R U R U2' // EPLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/14030",
          "by": "Stewy",
          "videoId": "dlR25UI7c8s"
        }
      }
    ]
  },
  {
    "eventId": "444",
    "kind": "average",
    "valueCs": 1856,
    "holder": {
      "name": "Tymon Kolasiński",
      "wcaId": "2016KOLA02"
    },
    "competition": {
      "id": "SeoulWinter2026",
      "name": "Seoul Winter 2026",
      "date": "2026-01-17"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 1916,
        "scramble": "L2 B2 D' R' D B L R2 D' L2 U' B2 R2 D' R2 F2 D' F U' Fw2 R L2 U B2 D Fw2 Rw2 L Uw2 L' B2 U' Fw R2 Fw' U Rw Uw' Rw F2 D Rw' D' L2",
        "scrambleSource": "wca",
        "solution": "y2 z // inspection\nF' r' U' r U' 3r' U r' // white\ny' u' r U2' r' // yellow\nz x' x' R2 U' r2' D' // WR\nU' U' r2' 3r2 U' // WO\nx' x' L U' // WB\nL2' 3r U 3r' r U r2' 3r2 U' U' 3r U' r // red\nr U r' U' 3r U r' U2' r // green\nU2 r U' r' // orange/blue\nz' y U R U' R' d' U' R U' R' u D2 L u D // WG\nL' U' L 3d R U' R' 3d' U' R U' R' y 3d' U' L' U L u' // RG/OB/YG\nU L' U L u L' U L u' // RB/OG\n3d R U' R' U' u 3d' U' L' U L d' // YB/YR/YO\nR' U' R L U' L' // 1st pair\nU' y U' R U' R' U R U R' // 2nd pair\ny' R U' R' U L' U' L // 3rd pair\nU2 3r U' R' U R U 3r' // 4th pair/ZBLS\nR' U2' R2 U2' R2' U' R2 U' R2' U R U // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/12510",
          "by": "Stewy",
          "videoId": "ikfjoalluIA"
        }
      },
      {
        "n": 2,
        "timeCs": 1801,
        "scramble": "R' L2 F2 B2 D F2 B2 R2 U' F2 U' R' B R2 B' L' B' R F B2 Uw2 Rw2 D B2 L' D' Fw2 U Rw2 Uw2 B2 D2 R' D' Fw' D Fw R Uw' Fw' B2 Uw D2 F2 L'",
        "scrambleSource": "wca",
        "solution": "y x' // inspection\nr' L' d U r' // yellow\nR' u2 y' r U2' r' // white\nz' U x' r B // WR\nx 3r' U r' 2L' F' // WB\nU R U' r 3r' U // WO\nL U 3r' r U r U 3r2 U' U' r2 // blue\nU2' r' U r // red\nr U r' // orange/green\nz' y y R u' y R U' R' u F' // WG\n3d U R U' R' u 3d' U' L' U L y L' U L U U R U' R' d' // YR/YB/RG/OG\nL' U L R U' R' u' U R U' R' u // YG\nR' F R F' R U' R' U d' L' U L d // OB/RB/YO\nU L' U L U L' U L U' L' U L // 1st pair\nR' U R D' R U' R' D // 2nd pair\nL U2 L' U L U' L' // 3rd pair\nU F' U' F R U R' // 4th pair/ZBLS\nU' U R U' R2' D' 3r U2 3r' D R2 U' R' U' R U' R' // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/12511",
          "by": "Stewy",
          "videoId": "ikfjoalluIA"
        }
      },
      {
        "n": 3,
        "timeCs": 1851,
        "scramble": "F' B L R2 U' L F R2 D2 L D2 L' B2 L' F2 B2 U2 L F2 B U' Uw2 F Uw2 F Uw2 L2 B' Uw2 F L2 U' F Rw' B2 Rw' U L F' Fw Uw2 L Fw Rw2 U2 Fw'",
        "scrambleSource": "wca",
        "solution": "y2 // inspection\nU' r U x' D l // yellow\ny' r' U' F2 r // white\nz' F' U U' U U r2' F // WG\n3r' U' r 3r' D' // WO\nx' U' L D l' L' U // WR\nL U 3r U 3r U' r' // red\n3r U r U 2L' // green\nU r r' U U r U r' // orange/blue\nx' z' u' U R U' R' u U' F D // WB\ny' u' L' U' L 3d R' U' R U y L' U L u // YR/YO\nU L' U L u' U2 y' R U' R' u // YG/YB\nU' F R' F' R d' L' U L u // RG/RB/OG\nU' R' U' R y' D' L U2 L' U L U' L' y U D // 1st/2nd pairs\nL' U' L U' L' U' L // 3rd pair\nU F R U R' U' F' U2 R U' R' // 4th pair/ZBLS\nU2 U R U R' U' R2 U R' U R U' U' R2' U' R U R' U // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/12512",
          "by": "Stewy",
          "videoId": "ikfjoalluIA"
        }
      },
      {
        "n": 4,
        "timeCs": 2164,
        "scramble": "B2 U2 R2 U2 F2 L' F2 L B2 L' B2 F' R' F2 U L B2 L2 D' F' Rw2 F2 Uw2 Fw2 D B U Rw2 Fw2 F D B' Rw B D Rw' D2 L2 Uw Rw' R L2 Fw Uw' L",
        "scrambleSource": "wca",
        "solution": "z2 x' // inspection\nD U' r' U r2 R' D' x r' U' r2 U r' // yellow\nx' d' U2 r U2' r' // white\nz' x' x' D U' r' D' // WB\nU' R U r 3r' U // WG\nx' U U' U' r2 3r' U // WR\nL2' 3r r' U 3r U' 3r r' U' U' 3r' r2 U' U' 3r2 r' U r U r2' // green\nU r' U r // orange\nU' r U2' r' // red/blue\nz' u' U 3d R U' R' u D R' D D // WO\nu 3d' U2' L' U L R U' R' U' y y u2' // OG/YR/OB\nR U' R' u U' 3d' L' U L u' U2 y' R U' R' u // YG/RB/YB\nU r' U2 r' D' r U2 r' D r2 // RG/YO\ny' U R U' R2' U' R // 1st pair\ny' U R U2' R' U2 R U' R' // 2nd pair\nU' L' U L U' L' U L U2' L' U L // 3rd pair\ny U F R' F' R U2 R U' R' // 4th pair/ZBLS\nU' R' U R U2' L' R' U R U' L // ZBLL\nR U R' U' r2' F2 U2' r2 R2' U2' F2 r2 U R U' R' U'// PParity",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/12513",
          "by": "Stewy",
          "videoId": "ikfjoalluIA"
        }
      },
      {
        "n": 5,
        "timeCs": 1609,
        "scramble": "U F' L2 F U2 L F' R D2 B' F2 D L2 D2 L2 F2 U' F2 L2 D Rw2 D' Fw2 Uw2 D F' D2 B D F Rw2 F' B2 Rw' Fw2 L U Fw' Rw B Uw2 R2 U' L2",
        "scrambleSource": "wca",
        "solution": "y2 // inspection\nU2 r' U' r2 // white/WB\nR2' r U' r' 3u F' U r U2' r' // yellow\nz r' 2L' U // WG\nx' r' 3r2' D // WO\n3r2 U U' 3r U' r // red\nr2 U' U' r' 2L' U' r' U2' r // green\n3r U r' U r // orange/blue\nz' y u' R U' R' u D L // WR\n3d 3d' u' y' R' U R y' u' L' U L u 3d' R U' R' y' 3d' L' U L u // YG/YR/YB/OB\nU' L' U L u' 3d R U' R' U' u // OG/RB\nU' R U' R' u' R' F R F' R U' R' d // RG/YO\nR' U' R // 1st pair\ny' U' R' U R // 2nd pair\ny' R' U R // 3rd pair\nU2 R U2' R' U R U' R' // 4th pair/ZBLS\nU U' U U R U' R' U R2 U' U' R' U' R U' R2' U R U' R' U // ZBLL",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/12514",
          "by": "Stewy",
          "videoId": "ikfjoalluIA"
        }
      }
    ]
  },
  {
    "eventId": "444bf",
    "kind": "average",
    "valueCs": 5939,
    "holder": {
      "name": "Stanley Chapel",
      "wcaId": "2016CHAP04"
    },
    "competition": {
      "id": "NewYorkMultimatePBQII2025",
      "name": "New York Multimate PBQ II 2025",
      "date": "2025-06-13"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 5783,
        "scramble": "F D' L' D2 F L2 F2 D2 F2 U2 L2 R D2 F' R2 U' D L' Rw2 U B2 D2 Fw2 Rw2 B2 L' U B2 D' L' Fw' U' R' Fw B Rw2 Fw2 L' Rw Fw Rw' R2 z' y2",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 6479,
        "scramble": "R' F D R' U2 R2 B2 L U2 F2 R U2 D F2 B' D' R2 B2 R2 Uw2 Fw2 F Uw2 U' D' F U D2 Rw2 F D F' Rw' D R' Fw2 F2 Uw' Fw Rw' U' R2 B' Uw y",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 5554,
        "scramble": "F2 D' L2 B D' F' D2 U R' F' L2 F2 L2 B D2 F D2 R2 D2 L2 Uw2 Rw2 L' U Fw2 D2 B2 L' R' Uw2 B2 Rw2 R2 Fw' D2 R Fw U' B2 L2 U2 Uw' B' L2 Fw' Uw2 x' y'",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "555",
    "kind": "average",
    "valueCs": 3319,
    "holder": {
      "name": "Timofei Tarasenko",
      "wcaId": "2019TARA09"
    },
    "competition": {
      "id": "GuangzhouGrandOpen2026",
      "name": "Guangzhou Grand Open 2026",
      "date": "2026-10-05"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 3542,
        "scramble": "Lw2 Uw2 F Uw' R' D2 Rw2 F L2 Dw Rw Fw R2 U L2 R Rw' F R Dw2 Rw' B2 Dw2 Bw2 R L' Fw F Lw' B2 U2 Rw Fw' Rw2 B' F Rw' L2 R' B Lw' B2 Rw' Dw B R' Lw' U' L2 Fw2 Uw2 Bw D' F' L' Fw2 L B2 Lw B2",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 3187,
        "scramble": "B2 Uw Lw2 U' Rw' Dw' R' F Dw' B' Lw2 B2 Fw U' Uw' D2 Lw L' Rw2 B' F2 D' Uw2 Fw2 Uw Lw' Rw2 R U R' B' L U' Uw2 D2 B' Fw2 D Dw' U' Lw' B Uw F Bw2 Uw Rw2 Fw Uw L' Dw R' D2 Bw2 Rw' Fw D' U2 R2 L",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 3715,
        "scramble": "Bw2 Uw Bw L Uw' Bw' Lw' Fw' D Fw2 Uw' L' Uw' Bw' Rw' Dw D2 U' B' Rw' Lw Bw2 Dw Uw' Bw2 B' D Rw2 Dw' Rw' Lw' Fw' Bw L F Dw' F2 Uw R2 U Bw U2 R' Fw' F2 Bw' U' B' D Rw2 U D2 Bw2 Dw Bw' F' Fw2 Lw2 Fw' Bw'",
        "scrambleSource": "wca"
      },
      {
        "n": 4,
        "timeCs": 3090,
        "scramble": "Dw Fw2 B2 Rw2 U B' Rw Fw F2 Bw' B' Uw D2 L U' D' F L2 B' R2 Fw' Rw2 U2 D2 B Dw Lw R L2 Bw2 Rw R' L2 B2 Fw2 F2 L' Lw2 F2 Rw2 Uw D' F2 B' Fw Lw2 Rw' F2 U' Fw' B' D' Fw2 F R2 F' Bw' Uw' B Bw",
        "scrambleSource": "wca"
      },
      {
        "n": 5,
        "timeCs": 3228,
        "scramble": "Dw B Rw' Uw' R Dw' Fw' Lw2 B2 L' F' D' Bw B2 Dw' U' B2 U' Rw' R' Lw' Fw2 Lw2 B2 Bw Dw2 L Uw2 Rw' U' Rw U2 D' Dw2 Lw' Fw L2 F' Rw' R Bw L Lw' Uw Lw' U2 L2 Lw2 F2 Dw2 Bw2 F Dw2 Bw' F2 Lw' Fw2 Bw2 B' R2",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "555bf",
    "kind": "average",
    "valueCs": 14763,
    "holder": {
      "name": "Stanley Chapel",
      "wcaId": "2016CHAP04"
    },
    "competition": {
      "id": "MichiganCubingClubEpsilon2019",
      "name": "Michigan Cubing Club Epsilon 2019",
      "date": "2019-12-15"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 15248,
        "scramble": "R B Lw2 Fw2 U' Fw Uw' B2 U' Fw B' L F Uw2 Dw' Bw U' Fw2 B' F Uw2 Fw' Lw Uw' Fw L2 Dw Rw' L2 B2 Uw2 Fw' L' Lw2 Rw2 Dw2 L' Rw R' Fw' Uw2 B2 Uw2 D F U2 Fw B2 L' Uw' F Dw' Rw Lw B2 F D2 Uw2 U 3Rw 3Uw'",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 14880,
        "scramble": "R' Rw U' L Rw' Lw Dw' D' Uw R Lw' D' B2 R Lw' L' F Uw2 Fw2 F L' U' F2 Fw Lw Bw Lw' L R F Lw2 L2 Dw' R' Fw' B D' Dw U Uw' B' U' R' F' R Uw2 F2 D2 Rw' D' Rw' Fw Lw2 Uw2 F2 Uw U' Lw U F 3Rw2 3Uw'",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 14162,
        "scramble": "L U2 Rw F' Bw' Lw2 Rw' Dw2 Uw2 L2 Dw2 L' Uw' U' Dw2 Bw2 Dw' F Rw L2 U Dw2 Fw' Uw2 Fw Rw2 Dw F R2 F2 B Rw Bw2 F2 Lw F2 Dw2 Lw2 Uw2 B2 Lw' F Uw' F' Lw F2 R' L B' Bw Lw U2 Dw R Lw' Fw D Rw2 B' 3Rw' 3Uw",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "777",
    "kind": "average",
    "valueCs": 9593,
    "holder": {
      "name": "Timofei Tarasenko",
      "wcaId": "2019TARA09"
    },
    "competition": {
      "id": "BeijingAutumnRivalry2026",
      "name": "Beijing Autumn Rivalry 2026",
      "date": "2026-10-01"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 9795,
        "scramble": "L 3Uw Fw U' Lw' U' 3Dw2 D' 3Bw' 3Lw2 Bw' Dw2 3Lw' L Bw2 3Lw Dw' U2 R' Fw 3Fw2 3Rw' F' 3Fw Rw2 3Fw' Rw2 D' 3Rw' 3Fw Lw2 Bw F2 3Lw B' Rw' Uw 3Bw Dw2 3Dw2 L2 3Uw Bw Dw' R F' 3Rw' U' B2 Lw2 R B2 R2 Dw' 3Uw' U' F2 Fw' 3Rw Lw' 3Lw B D 3Fw2 Rw2 Dw2 B Bw F2 Lw F R 3Rw' 3Uw' Fw2 B L' U' 3Uw2 D' F' Dw' Rw' 3Bw' Dw' D B 3Bw2 Rw2 U Dw 3Rw' B' 3Rw' Dw B2 R2 Dw2 Uw Rw",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 8747,
        "scramble": "U2 Bw L Dw F2 3Rw2 D2 R2 B Fw2 3Fw2 Bw2 3Rw' Fw B2 U2 D2 Lw' Fw2 Uw Rw 3Lw' 3Rw2 D U' Lw 3Fw' R' U2 Bw' L' B U 3Uw2 F2 3Dw' Bw 3Lw 3Bw' Lw2 B2 L' U 3Bw2 3Uw' Dw2 F2 U2 B Bw Lw Dw 3Dw2 R Uw Rw' L2 Fw2 Lw Rw2 Uw' U Fw 3Uw' D2 3Bw Rw Fw' F' Uw' 3Bw2 3Dw' D' Fw2 3Fw' 3Uw' Rw2 U L2 3Fw2 3Lw' F' 3Bw2 3Fw D B 3Bw2 U R2 3Fw Uw' Dw Lw Fw2 Lw' Fw2 3Uw Dw R' Uw",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 10237,
        "scramble": "3Rw R2 3Fw' 3Rw2 3Fw Uw' D2 B2 3Dw' D2 L' 3Fw' Uw2 3Dw2 Dw' B D2 3Uw2 L Fw 3Fw 3Lw' 3Rw 3Dw 3Rw2 Uw U' 3Fw2 Lw B2 R Fw Dw' F' 3Bw2 L R' 3Dw' U2 Dw' Lw B2 Rw2 Dw2 R 3Dw' 3Rw' F2 Lw2 3Fw' L' 3Bw2 3Dw2 Rw' 3Bw2 Bw' U' 3Fw2 Fw Lw2 U 3Lw 3Dw Rw2 3Rw' D2 L2 B Bw2 Lw2 Uw R2 Bw' U' Dw 3Lw2 Rw2 3Dw' Rw2 D2 L' Lw2 3Rw2 3Dw2 U2 3Rw L 3Uw U 3Rw 3Uw D Fw 3Uw2 3Rw2 R2 3Dw' 3Lw2 U' L2",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "pyram",
    "kind": "average",
    "valueCs": 114,
    "holder": {
      "name": "Lingkun Jiang (姜凌坤)",
      "wcaId": "2019JIAN54"
    },
    "competition": {
      "id": "ZhengzhouZest2025",
      "name": "Zhengzhou Zest 2025",
      "date": "2025-12-27"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 104,
        "scramble": "L R' B L' R L' R U' B' R' L' u r' b",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 322,
        "scramble": "B U' L' U L' B' R' U B L' R u' l r' b",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 97,
        "scramble": "U L' B' L U B' R U R L' U' u l' b'",
        "scrambleSource": "wca"
      },
      {
        "n": 4,
        "timeCs": 121,
        "scramble": "R B R B' L R' B' U B' R' L u' l r' b'",
        "scrambleSource": "wca"
      },
      {
        "n": 5,
        "timeCs": 116,
        "scramble": "B R' B L' R B R' U R B U' u' b",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "skewb",
    "kind": "average",
    "valueCs": 137,
    "holder": {
      "name": "Ignacy Samselski",
      "wcaId": "2022SAMS03"
    },
    "competition": {
      "id": "CFLJustynow2025",
      "name": "Cube Factory League Justynów 2025",
      "date": "2025-06-14"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 122,
        "scramble": "B L R' B' U' R U' B R' B R",
        "scrambleSource": "wca"
      },
      {
        "n": 2,
        "timeCs": 143,
        "scramble": "B L U B' U L B' L R' B R'",
        "scrambleSource": "wca"
      },
      {
        "n": 3,
        "timeCs": 116,
        "scramble": "B L B R' L B' U' L B L' B'",
        "scrambleSource": "wca"
      },
      {
        "n": 4,
        "timeCs": 146,
        "scramble": "L R B U' L' U' L' B R' U L'",
        "scrambleSource": "wca"
      },
      {
        "n": 5,
        "timeCs": 293,
        "scramble": "L R U L' U B U' R L U' L",
        "scrambleSource": "wca"
      }
    ]
  },
  {
    "eventId": "sq1",
    "kind": "average",
    "valueCs": 463,
    "holder": {
      "name": "Sameer Aggarwal",
      "wcaId": "2017AGGA01"
    },
    "competition": {
      "id": "CubinginSouthernOregon2025",
      "name": "Cubing in Southern Oregon 2025",
      "date": "2025-02-01"
    },
    "attempts": [
      {
        "n": 1,
        "timeCs": 808,
        "scramble": "(-3,2) / (1,-2) / (0,-3) / (-1,-4) / (3,0) / (0,-3) / (-2,0) / (3,0) / (-4,-3) / (1,0) / (2,0) / (0,-4)",
        "scrambleSource": "wca",
        "solution": "z2 // inspection\n-20/-20/20/0-1/ / /-30/ // CS Paired edges/3-2-1\n-3-2/2-1/-30/-2-5/33/2-1/-30/30/-21/ // OBL Hazard / Right Bird\n06 0-3/-30/22/1-2/0-3/0-3 03/-1-1/30/-2-2/30/-32/ /-10/06 // PBL Oa / M",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/11512",
          "by": "Jihun Yang",
          "videoId": "ASeYygaknSA"
        }
      },
      {
        "n": 2,
        "timeCs": 620,
        "scramble": "(0,-1) / (0,-3) / (-5,4) / (5,-3) / (0,-3) / (-2,-3) / (0,-4) / (-4,0) / (-4,0) / (-5,0) / (4,-4) / (1,0) / (6,-5)",
        "scrambleSource": "wca",
        "solution": "y2 // inspection\n-12/-40/-1-2/20/4-1/-30/ // CS Muffin/Left fist\n64/-4-1/30/-5-2/ // OBL Tie / Left Cut\n33 03/-30/33/0-3/-6-3/2-1/11/2-1/ / /11/-60/2-3 // PBL T / Gc",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/11513",
          "by": "Jihun Yang",
          "videoId": "ASeYygaknSA"
        }
      },
      {
        "n": 3,
        "timeCs": 342,
        "scramble": "(3,5) / (0,-3) / (-5,-5) / (-3,0) / (-3,-3) / (6,0) / (0,-4) / (-3,0) / (3,-3) / (-1,-2) / (4,-4) / (-2,0)",
        "scrambleSource": "wca",
        "solution": "z2 // inspection\n02/2-2/4-1/-30/ // CS Right Paw/Left Paw\n-13/-2-2/ // OBL COpp / COpp\n5-1/0-3/11/2-1/-21/-1-1/03/04 // PBL Y / V",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/11514",
          "by": "Jihun Yang",
          "videoId": "ASeYygaknSA"
        }
      },
      {
        "n": 4,
        "timeCs": 381,
        "scramble": "(0,2) / (-3,0) / (-2,-2) / (3,0) / (5,-4) / (3,0) / (0,-2) / (-3,0) / (0,-3) / (0,-3) / (-4,0) / (4,0) / (-4,0) / (2,0)",
        "scrambleSource": "wca",
        "solution": "z2 // inspection\n0-2/-23/-1-2/-30/ // CS Left 5-1/Paired edges\n-65/-2-2/-4-1/-36/ // OBL Right Bird / Right Yoshi\n14/2-1/-2-2/03/0-3/-42/4-2/-42 // PBL Aa / Ab",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/11515",
          "by": "Jihun Yang",
          "videoId": "ASeYygaknSA"
        }
      },
      {
        "n": 5,
        "timeCs": 388,
        "scramble": "(-5,-3) / (0,-3) / (-3,-3) / (-3,0) / (2,0) / (3,0) / (1,0) / (-2,0) / (-4,0) / (1,-4) / (0,-2) / (-4,0) / (0,-5) / (-3,0)",
        "scrambleSource": "wca",
        "solution": "-20/-20/2-3/-20/-2-1/-30/ // CS Left fist/Kite\n-43 -30/14/52/ // OBL Left Pair / Left Arrow\n41/-1-1/1-2/-1-1/1-2/-1-1/ // PBL Opp / Oa",
        "source": {
          "name": "reco.nz",
          "url": "https://reco.nz/solve/11516",
          "by": "Jihun Yang",
          "videoId": "ASeYygaknSA"
        }
      }
    ]
  }
] as const satisfies readonly WrEntry[];
