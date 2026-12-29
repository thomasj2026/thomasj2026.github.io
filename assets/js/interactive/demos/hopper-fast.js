// A build and its gains, found by an evolution search over body, tail, spring, motors and gains together, then refined on speed commands that kept
// changing at random, on a slippery floor and with extra delay. Legs stay 30 cm long.
import { DEFAULT } from '../models/hop.js';
export const TOP = 3, ACC = .6; // m/s, m/s2
export const FAST = { ...DEFAULT, "knee_at": "hip", "body_l": 0.2407, "body_h": 0.11, "tail_l": 0.262, "tail_tip": 0.03192, "tail_swing": 0, "stiffness": 94.44, "damping": 0.02082, "crouch": 0.7581, "height": 0.03273, "hip_motor": "EduLite 05", "knee_motor": "AK70-10", "ab_motor": "RobStride 00", "tail_motor": "RobStride 00", "side_motor": "GIM4305-10", "pitch_kp": 1.344, "pitch_kd": 1.338, "place_gain": 0.2769, "tail_gain": 0.2586, "K": {"wl": 20.37, "zl": 0.6692, "place": 0.3282, "vi": 0.09571, "spin": 0.3148, "swing": 0.5609, "tuck": 0.7622, "push": 0.1111, "wt": 1.677, "wf": 0.367, "zt": 2.192, "tf": 0.8012, "ff": 0.0001097, "vf": 0.2231} };
// what changed, for the panel: name, starting design, optimized. Speeds are the highest held for 30 s
export const SHEET = [['Top steady speed', '1.5 m/s', '3.0 m/s'], ['Weight', '3.9 kg', '5.5 kg'], ['Leg stiffness', '3.5 kN/m', '22 kN/m'], ['Body length', '20 cm', '24 cm'], ['Tail length', '25 cm', '26 cm'], ['Knee motor', 'at knee', 'at hip']];
// the same robot refitted to steer: a tail twice as long, retuned along with the steering gains
export const STEERED = { ...FAST, tail_swing: .35, "tail_l": 0.512, "place_gain": 0.2443, "pitch_kd": 2.662, "pitch_kp": 1.084, "tail_gain": 0.1623 };
