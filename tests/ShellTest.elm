module ShellTest exposing (suite)

import Expect
import Flowers
import Shell
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "shell"
        [ test "the flowers submodule names the library" <|
            \_ ->
                Flowers.name |> Expect.equal "Ophelia's Flowers"
        , test "morning and evening keep short names" <|
            \_ ->
                Expect.equal (Shell.shortLabel 0 "Morning Check-In") "Morning"
        , test "later sections keep their full name" <|
            \_ ->
                Expect.equal (Shell.shortLabel 4 "Coffee") "Coffee"
        , test "a click in More returns focus" <|
            \_ ->
                Expect.equal (Shell.restoresFocus False 4) True
        , test "an arrow leaves More alone" <|
            \_ ->
                Expect.equal (Shell.keepsMoreOpen True) True
        , test "an arrow does not pull focus back" <|
            \_ ->
                Expect.equal (Shell.restoresFocus True 4) False
        ]
