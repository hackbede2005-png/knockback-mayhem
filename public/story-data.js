(function () {
  function slide(id, speaker, vi, en) {
    return {
      id,
      image: `/assets/story/${id}.jpg`,
      voice: `/assets/story/voice/${id}.mp3`,
      speaker,
      vi,
      en
    };
  }

  window.CAMPAIGN_STORY = {
    stages: {
      '1': {
        title: 'MÀN 1 — CÂY HOA ANH ĐÀO',
        subtitle: 'Giấc Mơ Vỡ Vụn Dưới Tán Anh Đào',
        ostKey: 'ost_story',
        slides: [
          slide(
            's01_1',
            'Ký Ức Mờ Nhạt',
            'Tôi không nhớ gương mặt anh ấy trước ngày hôm đó... chỉ nhớ mùi tro khét quyện trong cánh hoa đào.',
            'I remember not his face before that fated dusk... only the scent of scorched ash, mingled with falling sakura petals.'
          ),
          slide(
            's01_2',
            'Đêm Overload 300%',
            'Trong ký ức mờ đục của tôi, Kael đứng giữa cơn bão Overload 300% — lạnh lùng quay lưng với cả thế giới.',
            'Within my fractured memory, Kael stood amidst the Overload storm—turning his back upon a shattering world, cold and unyielding.'
          ),
          slide(
            's01_3',
            'Giọng Nói Trong Đầu',
            'Nếu một ngày cậu tỉnh dậy mà quên hết tất cả... hãy cầm súng lên, và đừng bao giờ tha thứ cho tôi.',
            'Should you awaken one day stripped of all remembrance... take up your arms, and grant me no forgiveness.'
          )
        ]
      },
      '2': {
        title: 'MÀN 2 — CỐI XAY GIÓ',
        subtitle: 'Cánh Đồng Hoang Tàn & Chốt Chặn Hỏa Lực',
        ostKey: 'ost_story',
        slides: [
          slide(
            's02_1',
            'Hành Trình Cô Độc',
            'Không còn tiếng gió bình yên nữa. Mọi hòn đảo đều đã bị phong tỏa như một nhà tù khổng lồ.',
            'The gentle winds speak no more. Every drifting isle has been sealed away, bound like a vast and hollow prison.'
          ),
          slide(
            's02_2',
            'Lính Gác Cối Xay',
            'Quay về gốc anh đào đi! Càng đi lên cao, sự thật cậu tìm thấy sẽ càng khiến cậu hối hận!',
            'Return beneath the sakura boughs! The higher you ascend, the more bitterly the truth shall tear at your soul!'
          )
        ]
      },
      '3': {
        title: 'MÀN 3 — ĐỈNH NÚI MÂY',
        subtitle: 'Trận Chiến Chỉ Bom Trên Vực Sâu',
        ostKey: 'ost_story',
        slides: [
          slide(
            's03_1',
            'Cầu Gỗ Treo',
            'Họ sẵn sàng cho nổ tung cả cây cầu gỗ treo này... chỉ để cắt đứt đường lên Đền Thiên Đường.',
            'They would sunder even this trembling bridge in fire... all to sever the path toward the Sky Temple.'
          ),
          slide(
            's03_2',
            'Hiệp Khách Đỉnh Mây',
            'Vứt súng xuống đi! Trên vách đá này, chỉ có thuốc nổ và vực thẳm quyết định ai sống sót!',
            'Cast aside your firearms! Upon these cloud-veiled crags, only black powder and the abyss decree who endures!'
          )
        ]
      },
      '4': {
        title: 'MÀN 4 — ĐỈNH BĂNG CỰC QUANG',
        subtitle: 'Gặp Lại Người Sống Sót Duy Nhất',
        ostKey: 'ost_story',
        slides: [
          slide(
            's04_1',
            'Ren',
            'Đừng bắn! Là tôi — Ren đây... Cậu thực sự chẳng còn nhớ nổi một chút nào về chúng ta sao?',
            'Hold your fire! It is I—Ren... Do you truly recall not even a fleeting ember of who we once were?'
          ),
          slide(
            's04_2',
            'Ren',
            'Tôi đã trốn dưới lớp băng này nhiều năm. Kael không điên... nhưng có thứ gì đó anh ấy đang giấu sâu trong Nhà Máy Độc.',
            'For years I endured beneath this frozen veil. Kael is not mad... yet a grave secret lies buried deep within the Toxic Factory.'
          ),
          slide(
            's04_3',
            'Ren',
            'Bọn truy sát tới rồi! Để tôi bọc hậu cho cậu — chúng ta phá vòng vây 2 chọi 2!',
            'The hunters are upon us! I shall guard your flank—together, we break their encirclement!'
          )
        ]
      },
      '5': {
        title: 'MÀN 5 — NHÀ MÁY ĐỘC',
        subtitle: 'Phòng Thí Nghiệm Bị Niêm Phong',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's05_1',
            'Ren',
            'Đây là nơi Kael từng đưa cậu tới ngay sau đêm thảm họa... Nhìn những ống nghiệm ký ức kia đi.',
            'Here Kael bore you in the wake of that ruined night... Behold those shattered vessels of stolen memory.'
          ),
          slide(
            's05_2',
            'Hồ Sơ Hệ Thống',
            'ĐỐI TƯỢNG 01 — XÓA KÝ ỨC HOÀN TẤT. Chuyển toàn bộ gánh nặng Overload 300% sang vật chủ thay thế: KAEL.',
            'Subject Zero-One—memory purge complete. Transferring the full burden of Overload three hundred percent unto substitute vessel: Kael.'
          ),
          slide(
            's05_3',
            'Ren',
            'Lính bảo vệ đang tràn vào! Đừng gục ngã bây giờ — nếu Kael đã đánh đổi tất cả cho cậu, cậu phải tự mình lên gặp anh ấy!',
            'The wardens close in! Do not falter now—if Kael surrendered all for your sake, you must ascend and face him yourself!'
          ),
          slide(
            's05_4',
            'Ren',
            'Đi đi! Cửa khóa khí sắp sập rồi... Nhắn với Kael là tôi vẫn giữ lời hứa với anh ấy.',
            'Go! The iron seal is falling... Tell Kael that I kept my oath unto the very end.'
          )
        ]
      },
      '6': {
        title: 'MÀN 6 — PHẾ TÍCH SA MẠC',
        subtitle: 'Ảo Ảnh Quá Khứ & Bóng Ma Cát',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's06_1',
            'Cô Độc Giữa Bão Cát',
            'Ren ở lại phía sau rồi... Giữa sa mạc chết này, thứ đáng sợ nhất không phải kẻ địch — mà là những ký ức đang dần quay về.',
            'Ren remains behind in the dark... Amidst these dead sands, it is not the foe I dread—but the memories creeping back to claim me.'
          ),
          slide(
            's06_2',
            'Bóng Ma Cát',
            'Cậu còn dám bước tiếp sau khi biết nửa sự thật sao? Hãy xem cậu có nhìn thấy nổi tội lỗi của chính mình không!',
            'You dare press onward knowing half the truth? Let us see if your eyes can pierce the shadow of your own sin!'
          )
        ]
      },
      '7': {
        title: 'MÀN 7 — TRẠM VŨ TRỤ',
        subtitle: 'Quỹ Đạo Vỡ Nát & Hỗn Chiến Không Trọng Lực',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's07_1',
            'Quỹ Đạo Sụp Đổ',
            'Lõi Overload trên Đền Thiên Đường đang mất kiểm soát... Ngay cả Trạm Vũ Trụ cũng đã rơi vào hỗn loạn, không còn ai nghe lệnh ai nữa!',
            'The Overload core atop the Sky Temple unravels... Even this orbital bastion has succumbed to madness, where no command holds sway!'
          ),
          slide(
            's07_2',
            'Phi Hành Gia Alpha',
            'Trạm sắp rơi rồi! Không còn đồng minh hay mệnh lệnh gì hết — kẻ nào còn thở sẽ sống!',
            'The station falls from the heavens! There are no allies left, no banners—only the last soul drawing breath!'
          )
        ]
      },
      '8': {
        title: 'MÀN 8 — HẦM LỬA NÚI LỬA',
        subtitle: 'Thiên Tai Phun Trào & Địa Ngục Không Đường Lui',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's08_1',
            'Núi Lửa Phun Trào',
            'Mặt đất đang nứt toác! Năng lượng Overload của Kael không còn trụ được bao lâu nữa — cả ngọn núi lửa đang phun trào!',
            'The earth itself splits asunder! Kael can contain the Overload no longer—the mountain wakes in fury and flame!'
          ),
          slide(
            's08_2',
            'Lời Thề Chuộc Tội',
            'Nếu ký ức kia là thật... thì ngọn lửa này chính là thứ tôi đáng phải bước qua để trả nợ cho Kael.',
            'If those visions speak true... then through this crucible of fire I must walk, to answer the debt I owe to Kael.'
          ),
          slide(
            's08_3',
            'Quỷ Lửa Hầm Ngầm',
            'Thế giới sắp sập rồi! Kéo tất cả xuống biển dung nham này đi!!',
            'The realm collapses into ruin! Drag every last soul down into the molten sea!'
          )
        ]
      },
      '9': {
        title: 'MÀN 9 — THÀNH PHỐ CYBERPUNK',
        subtitle: 'Đêm Mưa Neon & 3 Cận Vệ Tinh Nhuệ',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's09_1',
            'Tĩnh Lặng Trước Cơn Bão',
            'Thành phố không còn một bóng người... Chỉ còn tiếng mưa và cột sét dẫn thẳng lên Đền Thiên Đường.',
            'Not a soul remains within these neon spires... only the weeping rain, and a pillar of lightning ascending to the Sky Temple.'
          ),
          slide(
            's09_2',
            'Kiếm Sĩ Bóng Đêm',
            'Dừng lại đi... Chúng tôi biết cậu là ai. Ngài Kael đã chịu đựng địa ngục suốt 5 năm chỉ để cậu không bao giờ phải nhớ ra!',
            'Stay your step... We know who you are. Lord Kael endured five years of silent torment so that you would never remember!'
          ),
          slide(
            's09_3',
            'Chấp Nhận Sự Thật',
            'Chính vì tôi đã nhớ ra... nên tôi càng không thể để anh ấy chết một mình trên kia được!',
            'It is precisely because I remember... that I will not leave him to perish alone above the clouds!'
          )
        ]
      },
      '10': {
        title: 'MÀN 10 — ĐỀN THIÊN ĐƯỜNG',
        subtitle: 'OVERLORD KAEL — Cơn Bão Tận Thế',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's10_1',
            'Đỉnh Đền Thiên Đường',
            'Gió bão gào thét, những quả cầu Overload trôi lơ lửng xé nát bầu trời... Thời gian của anh ấy sắp hết rồi.',
            'The tempest howls, and drifting spheres of Overload rend the heavens... His final hour draws nigh.'
          ),
          slide(
            's10_2',
            'OVERLORD KAEL',
            'Đáng lẽ cậu không nên lên đây... Nếu cậu đã quên được tôi, sao không sống một đời bình yên đi?',
            'You should never have climbed these steps... Having forgotten me, why did you not live a quiet life in peace?'
          ),
          slide(
            's10_3',
            'OVERLORD KAEL',
            'Được thôi... Vậy hãy giết Bạo Chúa này đi, trước khi thứ năng lượng trong ngực tôi kéo cả cậu xuống vực!',
            'So be it... Strike down this Tyrant then, before the ruin burning within my chest drags you into the abyss!'
          )
        ]
      },
      'boss_phase2': {
        title: 'BOSS PHASE 2 — SỰ THẬT VỠ ÒA',
        subtitle: 'Overload 300% Mất Kiểm Soát',
        ostKey: 'ost_story_sad',
        slides: [
          slide(
            's10_p2_1',
            'Mặt Nạ Vỡ Toang',
            'Vết nứt trên mặt nạ anh ấy... không chỉ có năng lượng. Đó là toàn bộ ký ức đã bị xóa của tôi!',
            'The fracture across his visor... it holds not merely lightning. Within it gleams every memory torn from my mind!'
          ),
          slide(
            's10_p2_2',
            'Kael',
            'Suỵt... Cậu không làm gì sai cả. Giờ thì BẮN ĐI — ĐỂ TÔI ĐƯỢC NGHỈ NGƠI!!',
            'Hush now... You committed no sin. Pull the trigger—and grant me rest at last!'
          ),
          slide(
            's10_p2_3',
            'PHASE 2: CUỒNG NỘ THIÊN LÔI',
            'OVERLOAD 300% MẤT KIỂM SOÁT — GIÓ BÃO, THIÊN LÔI KÉP & CẦU NĂNG LƯỢNG BÙNG NỔ!',
            'Overload three hundred percent unbound—tempest, twin crimson thunderbolts, and falling skyfire erupt!'
          )
        ]
      },
      'ending': {
        title: 'KẾT THÚC — BÌNH MINH KHÔNG THỂ ĐẢO NGƯỢC',
        subtitle: 'Kẻ Quên Lãng & Người Gánh Tội',
        ostKey: 'ost_ending',
        slides: [
          slide(
            'end_1',
            'Kael',
            'Đừng nhìn lại nữa nhé... Sống một cuộc đời thật rực rỡ — thay cho cả phần của tôi và Ren.',
            'Look back no more... Live a luminous life—for both Ren, and for me.'
          ),
          slide(
            'end_2',
            'Bình Minh Trên Đền Thiên Đường',
            'Cơn bão đã tắt. Mười vùng đất được cứu... nhưng trên đỉnh Đền Thiên Đường, chỉ còn lại tiếng gió và một chiếc vương miện vỡ đôi.',
            'The storm has fallen silent. The ten realms endure... yet atop the Sky Temple remain only the wind, and a crown sundered in twain.'
          ),
          slide(
            'end_3',
            'Dưới Gốc Hoa Anh Đào',
            'Cảm ơn anh, Kael... Tôi sẽ không bao giờ quên nữa.',
            'Thank you, Kael... Never again shall I forget.'
          )
        ]
      }
    }
  };
})();
