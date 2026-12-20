for i,dims in enumerate([(132,84,9),(120,140,4),(90,55,2)],1):
    with open(f'cad/P0{i}-flat.stl') as f:
        vertices=[list(map(float,line.split()[1:])) for line in f if line.strip().startswith('vertex ')]
    assert vertices and all(len(v)==3 for v in vertices)
    for j,(v,d) in enumerate(zip(zip(*vertices),dims)):
        print(i,j,min(v),max(v))
        assert abs(min(v))<.01 and abs(max(v)-d)<.01
