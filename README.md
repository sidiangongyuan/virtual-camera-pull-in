# Virtual Camera Pull-In: Keeping Frozen Streaming World Models Coherent under Fast Camera Motion

Kang Yang, Peng Wang, Deying Li, Yongcai Wang<br>
Renmin University of China

**[Project page](https://sidiangongyuan.github.io/virtual-camera-pull-in/)** · [Paper](paper.pdf) · [Explainer video, 6 min](https://sidiangongyuan.github.io/virtual-camera-pull-in/#explainer)

[![Native and pull-in videos of four frozen world models](assets/media/teaser.jpg)](https://sidiangongyuan.github.io/virtual-camera-pull-in/)

Streaming world models keep a bounded number of earlier frames, but the distance from the moving camera to these frames
has no bound. When the camera moves fast, four released models collapse into flat colour or noise within seconds.
**Virtual camera pull-in** lets a frozen model read each distant frame through a virtual camera within a fixed radius of
the current camera. It needs no training, edits a copy of the cached keys and values, and adds about 2% sampling time on LOCI-4step.

On the eight fast clips of LOCI-4step, flat frames fall from 61% to 2%, and the DINOv2 similarity to the ground truth
rises from 0.160 to 0.468.

## Code

We will release the code here.

## This repository

It holds the project page, a static site without a build step. To view it offline, clone the repository and open
`index.html` in a browser with H.264 support.

## Citation

```bibtex
@article{yang2026pullin,
  title = {Virtual Camera Pull-In: Keeping Frozen Streaming World Models Coherent under Fast Camera Motion},
  author = {Kang Yang and Peng Wang and Deying Li and Yongcai Wang},
  journal = {arXiv preprint},
  year = {2026}
}
```

## Credits

The scenes and recordings come from [CARLA](https://github.com/carla-simulator/carla#license) (CC BY),
[Unvanquished, map Vega](https://unvanquished.net/) (CC BY-SA 3.0) and
[NVIDIA Emerald Square](https://developer.nvidia.com/orca/nvidia-emerald-square) (CC BY-NC-SA 3.0), rendered in
LOCI-revisit-data, and from [KITTI](https://www.cvlibs.net/datasets/kitti/) (CC BY-NC-SA 3.0). The videos and images derived from
them keep these licences. The fonts are Geist (OFL 1.1) and the icons Tabler Icons (MIT); their licences are in `assets/`.
